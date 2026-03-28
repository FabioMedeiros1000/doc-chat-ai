export type PendingUploadStatus = 'uploading' | 'queued' | 'processing' | 'failed' | 'ready';

export type PendingUpload = {
  client_id: string;
  job_id?: string;
  name: string;
  status: PendingUploadStatus;
  error_message?: string;
};
