"use client";

import { forwardRef } from "react";

const digitsOnly = (value) => value.replace(/\D/g, "");

const PhoneInput = forwardRef(function PhoneInput({ onChange, onPaste, ...props }, ref) {
  const handleChange = (event) => {
    event.currentTarget.value = digitsOnly(event.currentTarget.value).slice(0, 10);
    onChange?.(event);
  };

  const handlePaste = (event) => {
    onPaste?.(event);
    if (event.defaultPrevented || !event.clipboardData) return;

    event.preventDefault();
    const input = event.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const available = Math.max(0, 10 - (input.value.length - (end - start)));
    const pasted = digitsOnly(event.clipboardData.getData("text")).slice(0, available);
    const value = input.value.slice(0, start) + pasted + input.value.slice(end);

    // Notify React through the native input event, including controlled fields.
    // Sanitize before maxLength can truncate spaces in a formatted paste.
    const view = input.ownerDocument.defaultView;
    const setter = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new view.Event("input", { bubbles: true }));
    input.setSelectionRange(start + pasted.length, start + pasted.length);
  };

  return (
    <input
      {...props}
      ref={ref}
      type="tel"
      inputMode="numeric"
      autoComplete={props.autoComplete || "tel"}
      minLength={10}
      maxLength={10}
      pattern="[0-9]{10}"
      onChange={handleChange}
      onPaste={handlePaste}
    />
  );
});

export default PhoneInput;
