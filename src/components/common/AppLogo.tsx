import { cn } from "@/lib/utils";

interface AppLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Simple geometric "AT" monogram in corporate navy (#0B1F3A) and emerald (#0F7A57).
 * Matches the logo used in Login, Header, app icon, and PDFs.
 */
export function AppLogo({ size = "md", className }: AppLogoProps) {
  const dimensions = size === "sm" ? "h-9 w-9" : size === "lg" ? "h-16 w-16" : "h-10 w-10";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(dimensions, "shrink-0 rounded-xl", className)}
    >
      <rect width="64" height="64" rx="14" fill="#0B1F3A" />
      <rect x="0" y="54" width="64" height="10" fill="#0F7A57" />
      <path
        d="M11 43L20.5 18H25.5L35 43H30L27.8 36.8H18.2L16 43H11ZM19.6 32.6H26.4L23 22.8L19.6 32.6Z"
        fill="#FFFFFF"
      />
      <path d="M35.5 22.4V18H53.5V22.4H46.9V43H42.1V22.4H35.5Z" fill="#FFFFFF" />
    </svg>
  );
}
