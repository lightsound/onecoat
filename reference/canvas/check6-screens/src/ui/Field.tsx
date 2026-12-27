import "./Field.css";
/// 見出しつきの入力欄。errorを渡すと赤くなる
export function Field(p: { label: string; value: string; hint?: string; error?: string }) {
  return (
    <label class="field">
      <b>{p.label}</b>
      <input value={p.value} aria-invalid={p.error ? "true" : undefined} />
      <small class={p.error ? "bad" : undefined}>{p.error ?? p.hint ?? ""}</small>
    </label>
  );
}
