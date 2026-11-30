// Errors that services throw. Actions turn them into Vietnamese messages for the UI.

export class AppError extends Error {
  constructor(public readonly userMessage: string) {
    super(userMessage);
    this.name = new.target.name;
  }
}

/** Missing, or belongs to someone else (we don't reveal which). */
export class NotFoundError extends AppError {
  constructor(message = "Không tìm thấy dữ liệu") { super(message); }
}

export class ForbiddenError extends AppError {
  constructor(message = "Bạn không có quyền thực hiện thao tác này") { super(message); }
}

/** The row changed in the meantime (another tab, another agent, double click). */
export class ConflictError extends AppError {
  constructor(message = "Hồ sơ đã thay đổi, vui lòng tải lại trang") { super(message); }
}

export class ValidationError extends AppError {}

/** For Server Actions: known errors → message, unknown errors → rethrow (shows the error page). */
export function toUserMessage(error: unknown): string {
  if (error instanceof AppError) return error.userMessage;
  throw error;
}
