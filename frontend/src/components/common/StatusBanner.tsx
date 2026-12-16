interface StatusBannerProps {
  variant: "loading" | "error" | "success" | "info";
  title: string;
  message?: string;
}

export function StatusBanner({ variant, title, message }: StatusBannerProps) {
  return (
    <div className={`status-banner status-banner--${variant}`} role={variant === "error" ? "alert" : "status"}>
      <strong className="status-banner__title">{title}</strong>
      {message ? <p className="status-banner__message">{message}</p> : null}
    </div>
  );
}
