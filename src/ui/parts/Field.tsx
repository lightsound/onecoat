/** 1つの文を書く欄。変換中のEnterでは送らない（ブラウザの標準のまま） */
export function Field(props: { label: string; value: string; onInput: (value: string) => void }) {
  return (
    <textarea
      aria-label={props.label}
      placeholder={props.label}
      rows={2}
      value={props.value}
      onInput={(e) => props.onInput(e.currentTarget.value)}
      class="min-h-8 flex-1 resize-none rounded-box border border-line bg-panel p-2 text-sm text-ink"
    />
  );
}
