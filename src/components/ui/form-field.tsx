import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  id: string;
  label: React.ReactNode;
  helper?: string | undefined;
  error?: string | null | undefined;
  required?: boolean | undefined;
  rightSlot?: React.ReactNode | undefined;
  children: React.ReactNode;
  className?: string | undefined;
}

export function FormField({
  id,
  label,
  helper,
  error,
  required,
  rightSlot,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-semibold text-foreground">
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </Label>
        {rightSlot}
      </div>
      {children}
      {error ? (
        <p
          className="flex items-center gap-1.5 text-[13px] font-medium text-destructive"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : (
        helper && <p className="text-[13px] text-muted-foreground">{helper}</p>
      )}
    </div>
  );
}

export interface TextInputFieldProps extends Omit<React.ComponentProps<typeof Input>, "id"> {
  id: string;
  label: React.ReactNode;
  helper?: string | undefined;
  error?: string | null | undefined;
  rightSlot?: React.ReactNode | undefined;
  wrapperClassName?: string | undefined;
}

export function TextInputField({
  id,
  label,
  helper,
  error,
  required,
  rightSlot,
  wrapperClassName,
  className,
  ...inputProps
}: TextInputFieldProps) {
  return (
    <FormField
      id={id}
      label={label}
      helper={helper}
      error={error}
      required={Boolean(required)}
      rightSlot={rightSlot}
      className={wrapperClassName}
    >
      <Input
        id={id}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          "min-h-12 h-12 rounded-lg text-base",
          error && "border-destructive focus-visible:ring-destructive",
          className,
        )}
        {...inputProps}
      />
    </FormField>
  );
}

export interface SelectFieldProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  "id"
> {
  id: string;
  label: React.ReactNode;
  helper?: string | undefined;
  error?: string | null | undefined;
  rightSlot?: React.ReactNode | undefined;
  wrapperClassName?: string | undefined;
}

export function SelectField({
  id,
  label,
  helper,
  error,
  required,
  rightSlot,
  wrapperClassName,
  className,
  children,
  ...selectProps
}: SelectFieldProps) {
  return (
    <FormField
      id={id}
      label={label}
      helper={helper}
      error={error}
      required={Boolean(required)}
      rightSlot={rightSlot}
      className={wrapperClassName}
    >
      <select
        id={id}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          "flex min-h-12 h-12 w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-base text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
          error && "border-destructive focus-visible:ring-destructive",
          className,
        )}
        {...selectProps}
      >
        {children}
      </select>
    </FormField>
  );
}

export function DateField(props: Omit<TextInputFieldProps, "type">) {
  return <TextInputField type="date" {...props} />;
}
