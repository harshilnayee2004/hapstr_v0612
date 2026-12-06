import { Camera, FolderOpen, MessageCircle } from 'lucide-react';

const QUESTIONS = [
  {
    icon: Camera,
    question: 'Which home had that kitchen?',
    answer:
      'Keep tour photos and impressions in the folder for that home, instead of mixed into your camera roll.',
  },
  {
    icon: FolderOpen,
    question: 'Where did I put those details?',
    answer:
      'Return to the property and your saved observations in one place, rather than piecing the visit together later.',
  },
  {
    icon: MessageCircle,
    question: 'What should I ask before offering?',
    answer:
      'Turn your notes into questions for your agent. Ask for inspections and disclosures, and follow up on anything unclear.',
  },
];

export default function FreeStartLandingProcess() {
  return (
    <section
      id="for-buyers"
      className="home-editorial scroll-mt-20 border-t border-[#E4DCD2] bg-[#F6F1EA] text-[#1A1A2E]"
    >
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-20">
        <div className="grid items-end gap-6 md:grid-cols-[1.1fr_0.9fr] md:gap-12">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
              Less searching.
              <br />
              More understanding.
            </h2>
          </div>
          <p className="max-w-md text-base leading-relaxed text-[#5C574F] md:justify-self-end">
            Remember what matters, long after you leave the open house.
          </p>
        </div>

        <div className="mt-10 grid items-stretch gap-8 md:grid-cols-2 md:gap-12">
          <div className="relative min-h-72 overflow-hidden rounded-2xl bg-[#1A1A2E] md:min-h-[28rem]">
            <img
              src="/images/home-viewing-editorial-v2.webp"
              alt="Buyers taking in the details of a sunlit kitchen"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A2E]/85 via-[#1A1A2E]/20 to-transparent" />
            <p className="absolute bottom-6 left-6 right-6 text-2xl font-semibold leading-snug tracking-tight text-[#F6F1EA]">
              The details fade.
              <br />
              Your folder doesn’t.
            </p>
          </div>

          <div className="flex flex-col justify-center divide-y divide-[#E4DCD2] rounded-2xl border border-[#E4DCD2] bg-white px-5 sm:px-6">
            {QUESTIONS.map(({ icon: Icon, question, answer }, index) => (
              <article key={question} className="py-6">
                <div className="mb-2 flex items-center gap-2 text-[#8A847C]">
                  <Icon className="h-4 w-4 text-[#1A1A2E]" />
                  <span className="text-[11px] font-semibold tracking-[0.16em]">0{index + 1}</span>
                </div>
                <h3 className="text-xl font-semibold tracking-tight">{question}</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[#5C574F]">{answer}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
