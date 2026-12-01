import { Story } from '@effect/ui/testing';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';

// StyleX is compiled by the Vite plugin only; tests stub the island's class names.
vi.mock('../export-queue/styles.js', () => ({
  classes: new Proxy({}, { get: (_target, name) => `eq-${String(name)}` }),
}));
import { ExportQueue } from '../export-queue/ExportQueue.js';
import { ExportQueueEvents, ExportQueueMessage, type ExportQueueModel, schedule } from '../export-queue/model.js';
import { ReleaseSnapshots, RunExport } from '../export-queue/services.js';

const story = <A>(body: (s: Effect.Success<ReturnType<typeof Story.make<typeof ExportQueue>>>) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(ExportQueue, {}), body)));

const request = (id: string, format: 'png' | 'webp' | 'webm' | 'mp4' = 'png', scale = 1) =>
  ExportQueueMessage.RequestedExport({ id, label: `seed ${id}`, format, scale });
const run = (id: string, format: 'png' | 'webp' | 'webm' | 'mp4' = 'png', scale = 1) =>
  RunExport.make({ id, format, scale });
const statuses = (model: ExportQueueModel) => model.jobs.map((job) => `${job.id}:${job.status}`);

const queueJob = (id: string, status: 'Queued' | 'Running' | 'Done') => ({
  id,
  label: id,
  format: 'png' as const,
  scale: 1,
  status,
  phase: null,
  progress: null,
  error: null,
  filename: null,
  attempts: 0,
});

describe('export queue island: update logic', () => {
  it('runs one job at a time and starts the next one when the first succeeds', () =>
    story((s) => {
      s.send(request('a')).send(request('b', 'webp', 2));
      expect(statuses(s.model)).toEqual(['a:Running', 'b:Queued']);
      s.expectExact(run('a'));
      s.resolve(run('a'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      expect(statuses(s.model)).toEqual(['a:Done', 'b:Running']);
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'PNG exported.' }));
      s.expectExact(run('b', 'webp', 2));
      s.resolve(run('b', 'webp', 2), ExportQueueMessage.SucceededRunExport({ id: 'b', filename: 'b.webp' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'b', status: 'Done', message: 'WEBP @2× exported.' }));
      s.expectNone();
    }));

  it('streams progress into the running row and ignores progress for other rows', () =>
    story((s) => {
      s.send(request('a', 'mp4')).send(request('b'));
      s.next(
        run('a', 'mp4'),
        ExportQueueMessage.ReportedExportProgress({ id: 'a', phase: 'rendering', progress: 0.42 }),
      );
      expect(s.model.jobs[0]).toMatchObject({ status: 'Running', phase: 'rendering', progress: 0.42 });
      // A late report for a queued job (stale stream) must not flip its state.
      s.send(ExportQueueMessage.ReportedExportProgress({ id: 'b', phase: 'rendering', progress: 0.9 }));
      expect(s.model.jobs[1]).toMatchObject({ status: 'Queued', progress: null });
      s.next(run('a', 'mp4'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.mp4' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'MP4 exported.' }));
      s.end(run('a', 'mp4'));
      expect(statuses(s.model)).toEqual(['a:Done', 'b:Running']);
      s.resolve(run('b'), ExportQueueMessage.SucceededRunExport({ id: 'b', filename: 'b.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'b', status: 'Done', message: 'PNG exported.' }));
    }));

  it('cancelling the running job interrupts its Command and starts the next one', () =>
    story((s) => {
      s.send(request('a'))
        .send(request('b'))
        .send(ExportQueueMessage.ClickedCancelJob({ id: 'a' }));
      expect(s.interrupted.map((command) => command.args)).toEqual([run('a').args]);
      expect(statuses(s.model)).toEqual(['a:Cancelled', 'b:Running']);
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Cancelled', message: 'PNG export cancelled.' }));
      s.expectExact(run('b'));
      s.resolve(run('b'), ExportQueueMessage.SucceededRunExport({ id: 'b', filename: 'b.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'b', status: 'Done', message: 'PNG exported.' }));
    }));

  it('cancelling a queued job interrupts nothing', () =>
    story((s) => {
      s.send(request('a'))
        .send(request('b'))
        .send(ExportQueueMessage.ClickedCancelJob({ id: 'b' }));
      expect(s.interrupted).toEqual([]);
      expect(statuses(s.model)).toEqual(['a:Running', 'b:Cancelled']);
      s.emitted(ExportQueueEvents.Settled({ id: 'b', status: 'Cancelled', message: 'PNG export cancelled.' }));
      s.resolve(run('a'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'PNG exported.' }));
      s.expectNone();
    }));

  it('a failure shows its reason and retry runs the same job again', () =>
    story((s) => {
      s.send(request('a', 'webp'));
      s.resolve(run('a', 'webp'), ExportQueueMessage.FailedRunExport({ id: 'a', reason: 'no WebP encoder' }));
      expect(s.model.jobs[0]).toMatchObject({ status: 'Failed', error: 'no WebP encoder', attempts: 1 });
      s.emitted(
        ExportQueueEvents.Settled({ id: 'a', status: 'Failed', message: 'WEBP export failed: no WebP encoder' }),
      );
      s.send(ExportQueueMessage.ClickedRetryJob({ id: 'a' }));
      expect(s.model.jobs[0]).toMatchObject({ status: 'Running', error: null, attempts: 2 });
      s.resolve(run('a', 'webp'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.webp' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'WEBP exported.' }));
    }));

  it('a late result from an interrupted run cannot resurrect a cancelled job', () =>
    story((s) => {
      s.send(request('a')).send(ExportQueueMessage.ClickedCancelJob({ id: 'a' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Cancelled', message: 'PNG export cancelled.' }));
      s.send(ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      expect(statuses(s.model)).toEqual(['a:Cancelled']);
      s.expectNone();
    }));

  it('cancel all interrupts the group once and settles every active job', () =>
    story((s) => {
      s.send(request('a')).send(request('b')).send(request('c'));
      s.resolve(run('a'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'PNG exported.' }));
      s.send(ExportQueueMessage.ClickedCancelAll());
      expect(statuses(s.model)).toEqual(['a:Done', 'b:Cancelled', 'c:Cancelled']);
      expect(s.interrupted.map((command) => command.args)).toEqual([run('b').args]);
      s.emitted(
        ExportQueueEvents.Settled({ id: 'b', status: 'Cancelled', message: 'PNG export cancelled.' }),
        ExportQueueEvents.Settled({ id: 'c', status: 'Cancelled', message: 'PNG export cancelled.' }),
      );
      s.expectNone();
    }));

  it('clear finished removes settled rows and releases their snapshots', () =>
    story((s) => {
      s.send(request('a')).send(request('b'));
      s.resolve(run('a'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'PNG exported.' }));
      s.send(ExportQueueMessage.ClickedClearFinished());
      expect(statuses(s.model)).toEqual(['b:Running']);
      s.expectExact(run('b'), ReleaseSnapshots.make({ ids: ['a'] }));
      s.resolve(ReleaseSnapshots.make({ ids: ['a'] }), undefined as never);
      s.resolve(run('b'), ExportQueueMessage.SucceededRunExport({ id: 'b', filename: 'b.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'b', status: 'Done', message: 'PNG exported.' }));
    }));

  it('a duplicate request id is ignored', () =>
    story((s) => {
      s.send(request('a')).send(request('a'));
      expect(statuses(s.model)).toEqual(['a:Running']);
      s.resolve(run('a'), ExportQueueMessage.SucceededRunExport({ id: 'a', filename: 'a.png' }));
      s.emitted(ExportQueueEvents.Settled({ id: 'a', status: 'Done', message: 'PNG exported.' }));
    }));

  it('schedule keeps FIFO order and never exceeds one running job', () => {
    expect(
      schedule([queueJob('a', 'Done'), queueJob('b', 'Queued'), queueJob('c', 'Queued')]).started.map((j) => j.id),
    ).toEqual(['b']);
    expect(schedule([queueJob('a', 'Running'), queueJob('b', 'Queued')]).started).toEqual([]);
  });
});
