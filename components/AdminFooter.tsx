"use client";

import { useEffect, useState } from "react";

type FooterLink = {
  label: string;
  href: string;
};

type FooterColumn = {
  title: string;
  links: FooterLink[];
};

type FooterSettingsForm = {
  storeName: string;
  storeDescription: string;
  phone: string;
  email: string;
  columns: FooterColumn[];
};

export default function AdminFooter() {
  const [form, setForm] = useState<FooterSettingsForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/admin/footer", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load footer settings.");
        }

        if (!cancelled) {
          setForm({
            storeName: data.settings.storeName ?? "",
            storeDescription: data.settings.storeDescription ?? "",
            phone: data.settings.phone ?? "",
            email: data.settings.email ?? "",
            columns: Array.isArray(data.settings.columns)
              ? data.settings.columns
              : [],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load footer settings."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateField<K extends keyof FooterSettingsForm>(
    field: K,
    value: FooterSettingsForm[K]
  ) {
    setForm((previous) =>
      previous ? { ...previous, [field]: value } : previous
    );
  }

  function updateColumnTitle(columnIndex: number, title: string) {
    setForm((previous) => {
      if (!previous) return previous;

      const columns = previous.columns.map((column, index) =>
        index === columnIndex ? { ...column, title } : column
      );

      return { ...previous, columns };
    });
  }

  function updateLink(
    columnIndex: number,
    linkIndex: number,
    field: keyof FooterLink,
    value: string
  ) {
    setForm((previous) => {
      if (!previous) return previous;

      const columns = previous.columns.map((column, index) => {
        if (index !== columnIndex) return column;

        const links = column.links.map((link, linkI) =>
          linkI === linkIndex ? { ...link, [field]: value } : link
        );

        return { ...column, links };
      });

      return { ...previous, columns };
    });
  }

  function addLink(columnIndex: number) {
    setForm((previous) => {
      if (!previous) return previous;

      const columns = previous.columns.map((column, index) =>
        index === columnIndex
          ? {
              ...column,
              links: [...column.links, { label: "", href: "" }],
            }
          : column
      );

      return { ...previous, columns };
    });
  }

  function removeLink(columnIndex: number, linkIndex: number) {
    setForm((previous) => {
      if (!previous) return previous;

      const columns = previous.columns.map((column, index) =>
        index === columnIndex
          ? {
              ...column,
              links: column.links.filter((_, linkI) => linkI !== linkIndex),
            }
          : column
      );

      return { ...previous, columns };
    });
  }

  function addColumn() {
    setForm((previous) =>
      previous
        ? {
            ...previous,
            columns: [
              ...previous.columns,
              { title: "New section", links: [] },
            ],
          }
        : previous
    );
  }

  function removeColumn(columnIndex: number) {
    setForm((previous) =>
      previous
        ? {
            ...previous,
            columns: previous.columns.filter(
              (_, index) => index !== columnIndex
            ),
          }
        : previous
    );
  }

  async function saveSettings() {
    if (!form) return;

    setError("");
    setMessage("");

    if (!form.storeName.trim()) {
      setError("Store name is required.");
      return;
    }

    if (!form.phone.trim()) {
      setError("Phone number is required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email address is required.");
      return;
    }

    if (form.columns.length === 0) {
      setError("Add at least one footer section.");
      return;
    }

    for (const column of form.columns) {
      if (!column.title.trim()) {
        setError("Every footer section needs a title.");
        return;
      }

      for (const link of column.links) {
        if (!link.label.trim() || !link.href.trim()) {
          setError(
            `Every link in "${column.title}" needs a label and a destination.`
          );
          return;
        }
      }
    }

    setSaving(true);

    try {
      const response = await fetch("/api/admin/footer", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: form.storeName.trim(),
          storeDescription: form.storeDescription.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          columns: form.columns.map((column) => ({
            title: column.title.trim(),
            links: column.links.map((link) => ({
              label: link.label.trim(),
              href: link.href.trim(),
            })),
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save footer settings.");
      }

      setMessage("Footer settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving footer settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-600">Loading footer settings...</p>;
  }

  if (!form) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {error || "Unable to load footer settings."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Footer Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Edit the store information and links shown in the website footer.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      <div className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="font-semibold text-gray-900">Store information</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Store name
            </label>
            <input
              value={form.storeName}
              onChange={(event) =>
                updateField("storeName", event.target.value)
              }
              maxLength={100}
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Phone number
            </label>
            <input
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              maxLength={30}
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              value={form.storeDescription}
              onChange={(event) =>
                updateField("storeDescription", event.target.value)
              }
              maxLength={300}
              rows={2}
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Email address
            </label>
            <input
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              maxLength={254}
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Footer sections</h2>

          <button
            type="button"
            onClick={addColumn}
            className="rounded-lg border px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
          >
            + Add section
          </button>
        </div>

        {form.columns.map((column, columnIndex) => (
          <div
            key={columnIndex}
            className="space-y-3 rounded-xl border bg-white p-5"
          >
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={column.title}
                onChange={(event) =>
                  updateColumnTitle(columnIndex, event.target.value)
                }
                placeholder="Section title"
                maxLength={100}
                className="flex-1 rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:border-blue-500"
              />

              <button
                type="button"
                onClick={() => removeColumn(columnIndex)}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Remove section
              </button>
            </div>

            <div className="space-y-2">
              {column.links.map((link, linkIndex) => (
                <div
                  key={linkIndex}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    value={link.label}
                    onChange={(event) =>
                      updateLink(
                        columnIndex,
                        linkIndex,
                        "label",
                        event.target.value
                      )
                    }
                    placeholder="Link label"
                    maxLength={100}
                    className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />

                  <input
                    value={link.href}
                    onChange={(event) =>
                      updateLink(
                        columnIndex,
                        linkIndex,
                        "href",
                        event.target.value
                      )
                    }
                    placeholder="/page-path"
                    maxLength={300}
                    className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />

                  <button
                    type="button"
                    onClick={() => removeLink(columnIndex, linkIndex)}
                    className="shrink-0 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addLink(columnIndex)}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              + Add link
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={saveSettings}
        disabled={saving}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save Footer Settings"}
      </button>
    </div>
  );
}