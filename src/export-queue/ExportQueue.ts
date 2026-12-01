import { Command } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Progress } from '@effect/ui-kit';
import {
  type ExportJob,
  ExportQueueEvents,
  ExportQueueMessage,
  ExportQueueModel,
  formatLabel,
  isFinished,
  patchJob,
  schedule,
  settledMessage,
} from './model.js';
import { ReleaseSnapshots, RunExport } from './services.js';
import { classes } from './styles.js';

const ExportQueueDef = Html.component({
  name: 'ExportQueue',
  model: ExportQueueModel,
  message: ExportQueueMessage,
  events: ExportQueueEvents,
});

const startCommand = (job: ExportJob) => RunExport.make({ id: job.id, format: job.format, scale: job.scale });

const STATUS_TEXT: Record<ExportJob['status'], string> = {
  Queued: 'Queued',
  Running: 'Running',
  Done: 'Done',
  Cancelled: 'Cancelled',
  Failed: 'Failed',
};

const jobName = (job: ExportJob) => `${formatLabel(job.format)}${job.scale !== 1 ? ` @${job.scale}×` : ''}`;

const JobActions = ExportQueueDef.fragment((h, job: ExportJob) =>
  job.status === 'Queued' || job.status === 'Running'
    ? h.button
        .on('click', ExportQueueMessage.ClickedCancelJob({ id: job.id }))
        .attr('type', 'button')
        .attr('aria-label', `Cancel ${jobName(job)} export`)
        .class(classes.button)
        .children('Cancel')
    : job.status === 'Failed' || job.status === 'Cancelled'
      ? h.button
          .on('click', ExportQueueMessage.ClickedRetryJob({ id: job.id }))
          .attr('type', 'button')
          .attr('aria-label', `Retry ${jobName(job)} export`)
          .class(classes.button)
          .children('Retry')
      : null,
);

const JobRow = ExportQueueDef.fragment((h, job: ExportJob) =>
  h.li
    .key(job.id)
    .class(classes.row)
    .attr('data-status', job.status)
    .children(
      h.div
        .class(classes.line)
        .children(
          h.span.class(classes.name).children(`${jobName(job)} · ${job.label}`),
          h.div
            .class(classes.actions)
            .children(h.span.class(classes.status).children(STATUS_TEXT[job.status]), JobActions(h, job)),
        ),
      job.status === 'Running' &&
        Progress(h, {
          key: job.id,
          props: { value: job.progress === null ? null : job.progress * 100 },
          view: (progress) =>
            progress
              .root(h.div.class(classes.progress))
              .children(
                progress.label(h.span.class(classes.progressLabel)).children(job.phase ?? 'Working'),
                progress.value(h.span.class(classes.progressValue)),
                progress.track(h.div.class(classes.track)).children(progress.indicator(h.div.class(classes.indicator))),
              ),
        }),
      job.status === 'Failed' &&
        job.error !== null &&
        h.p.class(classes.error).attr('role', 'alert').children(job.error),
      job.status === 'Done' && job.filename !== null && h.p.class(classes.hint).children(job.filename),
    ),
);

export const ExportQueue = ExportQueueDef.make({
  init: () => ({ jobs: [] }),
  update: {
    RequestedExport: ($, { id, label, format, scale }) => {
      if ($.model.jobs.some((job) => job.id === id)) return $.model;
      const queued: ExportJob = {
        id,
        label,
        format,
        scale,
        status: 'Queued',
        phase: null,
        progress: null,
        error: null,
        filename: null,
        attempts: 0,
      };
      const plan = schedule([...$.model.jobs, queued]);
      return $.set({ jobs: plan.jobs }).run(...plan.started.map(startCommand));
    },

    ClickedCancelJob: ($, { id }) => {
      const job = $.model.jobs.find((candidate) => candidate.id === id);
      if (!job || isFinished(job)) return $.model;
      const plan = schedule(patchJob($.model.jobs, id, (current) => ({ ...current, status: 'Cancelled' })));
      const settled = ExportQueueEvents.Settled({ id, status: 'Cancelled', message: settledMessage(job, 'Cancelled') });
      const step = $.set({ jobs: plan.jobs }).emit(settled);
      // A queued job never started: nothing to interrupt.
      return job.status === 'Running'
        ? step.run(Command.interrupt(RunExport, { id }), ...plan.started.map(startCommand))
        : step.run(...plan.started.map(startCommand));
    },

    ClickedRetryJob: ($, { id }) => {
      const job = $.model.jobs.find((candidate) => candidate.id === id);
      if (!job || (job.status !== 'Failed' && job.status !== 'Cancelled')) return $.model;
      const plan = schedule(
        patchJob($.model.jobs, id, (current) => ({
          ...current,
          status: 'Queued',
          phase: null,
          progress: null,
          error: null,
        })),
      );
      return $.set({ jobs: plan.jobs }).run(...plan.started.map(startCommand));
    },

    ClickedCancelAll: ($) => {
      const active = $.model.jobs.filter((job) => !isFinished(job));
      if (!active.length) return $.model;
      return $.evolve({
        jobs: (jobs) => jobs.map((job) => (isFinished(job) ? job : { ...job, status: 'Cancelled' as const })),
      })
        .run(Command.interrupt(RunExport))
        .emit(
          ...active.map((job) =>
            ExportQueueEvents.Settled({ id: job.id, status: 'Cancelled', message: settledMessage(job, 'Cancelled') }),
          ),
        );
    },

    ClickedClearFinished: ($) => {
      const finished = $.model.jobs.filter(isFinished);
      if (!finished.length) return $.model;
      return $.evolve({ jobs: (jobs) => jobs.filter((job) => !isFinished(job)) }).run(
        ReleaseSnapshots.make({ ids: finished.map((job) => job.id) }),
      );
    },

    ReportedExportProgress: ($, { id, phase, progress }) =>
      $.evolve({
        jobs: (jobs) => patchJob(jobs, id, (job) => (job.status === 'Running' ? { ...job, phase, progress } : job)),
      }),

    SucceededRunExport: ($, { id, filename }) => {
      const job = $.model.jobs.find((candidate) => candidate.id === id);
      if (job?.status !== 'Running') return $.model;
      const plan = schedule(
        patchJob($.model.jobs, id, (current) => ({ ...current, status: 'Done', progress: 1, phase: null, filename })),
      );
      return $.set({ jobs: plan.jobs })
        .run(...plan.started.map(startCommand))
        .emit(ExportQueueEvents.Settled({ id, status: 'Done', message: settledMessage(job, 'Done') }));
    },

    FailedRunExport: ($, { id, reason }) => {
      const job = $.model.jobs.find((candidate) => candidate.id === id);
      if (job?.status !== 'Running') return $.model;
      const plan = schedule(
        patchJob($.model.jobs, id, (current) => ({ ...current, status: 'Failed', phase: null, error: reason })),
      );
      return $.set({ jobs: plan.jobs })
        .run(...plan.started.map(startCommand))
        .emit(ExportQueueEvents.Settled({ id, status: 'Failed', message: settledMessage(job, 'Failed', reason) }));
    },
  },
  view: (h, model) =>
    h.section
      .class(classes.root)
      .attr('aria-label', 'Export queue')
      .children(
        h.div
          .class(classes.header)
          .children(
            h.h2.class(classes.title).children(`Export queue (${model.jobs.filter((job) => !isFinished(job)).length})`),
            h.div
              .class(classes.actions)
              .children(
                model.jobs.some((job) => !isFinished(job)) &&
                  h.button
                    .on('click', ExportQueueMessage.ClickedCancelAll())
                    .attr('type', 'button')
                    .class(classes.button)
                    .children('Cancel all'),
                model.jobs.some(isFinished) &&
                  h.button
                    .on('click', ExportQueueMessage.ClickedClearFinished())
                    .attr('type', 'button')
                    .class(classes.button)
                    .children('Clear finished'),
              ),
          ),
        model.jobs.length === 0
          ? h.p.class(classes.hint).children('No exports queued. Use “Add to queue” in the export panel.')
          : h.ul.class(classes.list).children(model.jobs.map((job) => JobRow(h, job))),
      ),
});
