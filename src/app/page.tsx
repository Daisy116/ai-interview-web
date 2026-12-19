const highlights = [
  {
    number: "01",
    title: "貼近真實情境",
    description: "從常見面試題開始，熟悉每一次回答的節奏。",
  },
  {
    number: "02",
    title: "練習口語表達",
    description: "透過語音模擬，把想法說得更清楚、更有自信。",
  },
  {
    number: "03",
    title: "隨時為自己準備",
    description: "依照自己的步調練習，讓準備變得更簡單。",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8f5] text-[#17231f]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <a
          aria-label="面試練習室首頁"
          className="flex items-center gap-3 font-semibold tracking-wide"
          href="#top"
        >
          <span className="flex size-10 items-center justify-center rounded-2xl bg-[#193f35] text-sm text-white">
            AI
          </span>
          <span>面試練習室</span>
        </a>
        <a
          className="rounded-full border border-[#d8dfd8] px-5 py-2.5 text-sm font-medium transition hover:border-[#193f35] hover:bg-white"
          href="#about"
        >
          了解更多
        </a>
      </header>

      <section
        className="mx-auto grid min-h-[590px] w-full max-w-6xl items-center gap-14 px-6 py-16 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-24"
        id="top"
      >
        <div className="max-w-2xl">
          <p className="mb-7 inline-flex items-center gap-2 rounded-full bg-[#e8eee8] px-4 py-2 text-sm font-medium text-[#315c4d]">
            <span aria-hidden="true" className="size-2 rounded-full bg-[#5b9479]" />
            為下一個機會，做好準備
          </p>
          <h1 className="text-5xl font-semibold leading-[1.15] tracking-tight sm:text-6xl">
            AI 語音
            <br />
            模擬面試
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-[#64716b]">
            練習回答、整理思路，讓你在正式面試時，更自在地說出自己的優勢。
          </p>
          <a
            className="mt-9 inline-flex items-center gap-3 rounded-full bg-[#193f35] px-7 py-4 font-medium text-white transition hover:bg-[#285b4c]"
            href="#about"
          >
            開始準備
            <span aria-hidden="true">→</span>
          </a>
          <p className="mt-5 text-sm text-[#849089]">按照自己的步調，練習每一次回答</p>
        </div>

        <div
          aria-label="語音面試練習示意圖"
          className="relative mx-auto flex aspect-square w-full max-w-[410px] items-center justify-center rounded-[2.5rem] bg-[#e8eee8] p-8"
          role="img"
        >
          <div className="absolute left-8 top-8 rounded-full bg-white/80 px-4 py-2 text-xs font-medium tracking-wide text-[#537163]">
            語音練習中
          </div>
          <div className="flex size-44 items-center justify-center rounded-full bg-[#193f35] shadow-[0_24px_70px_rgba(25,63,53,0.2)] sm:size-52">
            <div className="flex h-14 items-center gap-2" aria-hidden="true">
              {[18, 32, 48, 25, 42, 56, 30, 45, 22].map((height, index) => (
                <span
                  className="w-1.5 rounded-full bg-[#d7e8d9]"
                  key={index}
                  style={{ height }}
                />
              ))}
            </div>
          </div>
          <div className="absolute bottom-8 right-8 rounded-2xl bg-white px-4 py-3 text-sm text-[#52645a] shadow-sm">
            一步一步，練習更好的表達
          </div>
        </div>
      </section>

      <section
        className="mx-auto w-full max-w-6xl px-6 pb-24 pt-10 sm:px-10"
        id="about"
      >
        <div className="mb-10 max-w-xl">
          <p className="text-sm font-semibold tracking-[0.16em] text-[#668276]">
            為你準備的練習
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            把緊張，慢慢練成自信。
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {highlights.map((highlight) => (
            <article
              className="rounded-3xl border border-[#e5e9e3] bg-white/70 p-7"
              key={highlight.number}
            >
              <p className="text-sm font-medium text-[#789084]">
                {highlight.number}
              </p>
              <h3 className="mt-6 text-lg font-semibold">{highlight.title}</h3>
              <p className="mt-3 leading-7 text-[#6b7771]">
                {highlight.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#e5e9e3] px-6 py-6 text-center text-sm text-[#849089]">
        為每一次重要的對話，做好準備。
      </footer>
    </main>
  );
}
