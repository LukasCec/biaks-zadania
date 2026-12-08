import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { AttackStatus } from "../types";
import { attackStatusClass, attackStatusLabel } from "./format";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
      {children && <p className="mt-1 max-w-3xl text-sm text-gray-600">{children}</p>}
    </div>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-6 rounded-md border border-gray-300 bg-white p-4">
      {title && <h2 className="mb-3 text-base font-semibold text-gray-900">{title}</h2>}
      {children}
    </section>
  );
}

export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

export function SqlBlock({ sql }: { sql: string }) {
  return (
    <pre className="overflow-x-auto rounded-md border border-gray-300 bg-gray-50 p-3 font-mono text-sm text-gray-900">
      {sql}
    </pre>
  );
}

export function StatusBadge({ status }: { status: AttackStatus }) {
  return (
    <span className={`inline-block rounded-md border px-2 py-0.5 text-sm font-medium ${attackStatusClass[status]}`}>
      {attackStatusLabel[status]}
    </span>
  );
}

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

export function SecondaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md border border-gray-400 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

export const inputClass =
  "rounded-md border border-gray-400 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-accent focus:outline-none";

export function TableWrapper({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}

export const thClass = "border-b border-gray-300 bg-gray-50 px-3 py-2 text-left font-semibold text-gray-700";
export const tdClass = "border-b border-gray-200 px-3 py-2 align-top";
