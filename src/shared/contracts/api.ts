export type ApiErrorShape = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  request_id?: string;
};

export type ApiPayload<T> = {
  data?: T;
  error?: ApiErrorShape;
};
