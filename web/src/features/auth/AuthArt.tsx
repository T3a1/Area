import { cx, type Pastel } from '../../ui'

const backgrounds: Record<Pastel, string> = { violet: 'bg-violet', mint: 'bg-mint', yellow: 'bg-yellow', pink: 'bg-pink', blue: 'bg-blue' }

// The Blocs shapes of the auth mockups: decorative, the text under them says the same thing.
export function AuthArt({ tone, title, body }: { tone: Pastel; title: string; body: string }) {
  const square = tone === 'violet' ? 'bg-paper' : 'bg-violet'
  const dome = tone === 'mint' ? 'bg-paper' : 'bg-mint'
  return (
    <div className={cx('relative flex flex-1 flex-col justify-end overflow-hidden rounded-5xl p-12', backgrounds[tone])}>
      <div aria-hidden="true">
        <span className={cx('absolute left-[9%] top-[7%] size-35 rounded-5xl', square)} />
        <span className="absolute right-[10%] top-[14%] size-45 rounded-full bg-yellow" />
        <span className={cx('absolute left-[17%] top-[35%] h-37 w-50 rounded-t-full rounded-b-2xl', dome)} />
        <span className="absolute right-[13%] top-[42%] flex size-37 items-center justify-center rounded-5xl border-4 border-dashed border-ink text-5xl font-bold">
          +
        </span>
      </div>
      <p className="relative max-w-[460px] text-[32px] leading-[38px] font-extrabold tracking-[-1px]">{title}</p>
      <p className="relative mt-3 max-w-[440px] text-secondary">{body}</p>
    </div>
  )
}
