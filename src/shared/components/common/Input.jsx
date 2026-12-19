import React, { forwardRef } from 'react';

export const Input = forwardRef(
  (
    {
      label,
      id,
      type = 'text',
      placeholder,
      value,
      onChange,
      error,
      errorTestId,
      icon: Icon,
      rightSlot,
      required = false,
      className = '',
      disabled = false,
      helperText,
      ...props
    },
    ref
  ) => {
    return (
      <div className={`w-full ${className}`}>
        {label && (
          <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
        )}
        <div className="relative">
          {Icon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
          )}
          <input
            ref={ref}
            id={id}
            type={type}
            disabled={disabled}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            aria-invalid={Boolean(error)}
            className={`w-full rounded-xl border ${
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200 dark:focus:ring-rose-500/30'
                : 'border-slate-300 dark:border-slate-700 focus:border-orange-500 focus:ring-orange-200 dark:focus:ring-orange-500/30'
            } bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3.5 py-2.5 ${
              Icon ? 'pl-11' : ''
            } ${rightSlot ? 'pr-11' : ''} text-sm transition-colors focus:outline-none focus:ring-3 disabled:opacity-75 disabled:bg-slate-100 dark:disabled:bg-slate-900/70 disabled:text-slate-500 dark:disabled:text-slate-400`}
            {...props}
          />
          {rightSlot && (
            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center">
              {rightSlot}
            </div>
          )}
        </div>
        {error ? (
          <p
            data-testid={errorTestId}
            role="alert"
            className="mt-1.5 text-xs text-rose-500 font-medium"
          >
            {error}
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;

