export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors: ApiErrorDetail[];
  stack?: string;
}

export interface HealthCheckData {
  status: "healthy" | "unhealthy";
  environment: string;
  database: "connected" | "disconnected";
  timestamp: string;
}
