export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
  traceId: string;
  timestamp: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
}
