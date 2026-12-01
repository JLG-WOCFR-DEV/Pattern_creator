import { UiSchema } from '@effect/ui';
import { Schema } from 'effect';

/** Formats the queue can run through the existing Effect export pipeline. */
export const ExportJobFormat = Schema.Literals(['png', 'webp', 'webm', 'mp4']);
export type ExportJobFormat = typeof ExportJobFormat.Type;

export const ExportJobStatus = Schema.Literals(['Queued', 'Running', 'Done', 'Cancelled', 'Failed']);
export type ExportJobStatus = typeof ExportJobStatus.Type;

export const ExportJob = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  format: ExportJobFormat,
  scale: Schema.Number,
  status: ExportJobStatus,
  /** Pipeline phase reported by the running export (`preparing`, `rendering`, …). */
  phase: Schema.NullOr(Schema.String),
  /** 0..1 while known; null while indeterminate. */
  progress: Schema.NullOr(Schema.Number),
  error: Schema.NullOr(Schema.String),
  filename: Schema.NullOr(Schema.String),
  attempts: Schema.Number,
});
export type ExportJob = typeof ExportJob.Type;

export const ExportQueueModel = Schema.Struct({ jobs: Schema.Array(ExportJob) });
export type ExportQueueModel = typeof ExportQueueModel.Type;

export const ExportQueueMessage = UiSchema.TaggedEnum({
  /** Sent from React through the mount handle; the config snapshot is already stored. */
  RequestedExport: { id: Schema.String, label: Schema.String, format: ExportJobFormat, scale: Schema.Number },
  ClickedCancelJob: { id: Schema.String },
  ClickedRetryJob: { id: Schema.String },
  ClickedCancelAll: {},
  ClickedClearFinished: {},
  ReportedExportProgress: { id: Schema.String, phase: Schema.String, progress: Schema.NullOr(Schema.Number) },
  SucceededRunExport: { id: Schema.String, filename: Schema.String },
  FailedRunExport: { id: Schema.String, reason: Schema.String },
});
export type ExportQueueMessage = typeof ExportQueueMessage.Type;

export const ExportQueueEvents = UiSchema.TaggedEnum({
  /** A job reached a final state; React turns this into its usual toast. */
  Settled: { id: Schema.String, status: Schema.Literals(['Done', 'Cancelled', 'Failed']), message: Schema.String },
});
export type ExportQueueEvents = typeof ExportQueueEvents.Type;

/** Exports compete for the main thread, canvas memory and download prompts: run one at a time. */
export const MAX_RUNNING = 1;

export const isFinished = (job: ExportJob) =>
  job.status === 'Done' || job.status === 'Cancelled' || job.status === 'Failed';

export const formatLabel = (format: ExportJobFormat) => format.toUpperCase();

export function patchJob(
  jobs: ReadonlyArray<ExportJob>,
  id: string,
  patch: (job: ExportJob) => ExportJob,
): ReadonlyArray<ExportJob> {
  return jobs.map((job) => (job.id === id ? patch(job) : job));
}

/** Promote queued jobs (FIFO) while there is a free slot; returns the jobs to start. */
export function schedule(jobs: ReadonlyArray<ExportJob>): {
  jobs: ReadonlyArray<ExportJob>;
  started: ReadonlyArray<ExportJob>;
} {
  let free = MAX_RUNNING - jobs.filter((job) => job.status === 'Running').length;
  const started: ExportJob[] = [];
  const next = jobs.map((job) => {
    if (free <= 0 || job.status !== 'Queued') return job;
    free -= 1;
    const running: ExportJob = {
      ...job,
      status: 'Running',
      phase: 'preparing',
      progress: 0,
      error: null,
      attempts: job.attempts + 1,
    };
    started.push(running);
    return running;
  });
  return { jobs: next, started };
}

export function settledMessage(job: ExportJob, status: 'Done' | 'Cancelled' | 'Failed', detail?: string): string {
  const name = `${formatLabel(job.format)}${job.scale !== 1 ? ` @${job.scale}×` : ''}`;
  if (status === 'Done') return `${name} exported.`;
  if (status === 'Cancelled') return `${name} export cancelled.`;
  return `${name} export failed: ${detail ?? 'unknown error'}`;
}
