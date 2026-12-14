import {ExternalLink} from 'lucide-react';

interface FooterProps {
  facebookUrl: string;
}

export default function Footer({facebookUrl}: FooterProps) {
  return (
    <footer className="border-t border-[#C8A24E]/20 bg-[#04120D] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-amiri text-xl font-bold text-[#E4CA88]">
            منصة المهر — الأستاذ محمد المهر
          </p>
          <p className="mt-1 text-xs text-[#B9B2A4]">
            منصة تعليمية مخصّصة لطلاب المرحلتين الإعدادية والثانوية بالأزهر
            الشريف فقط · بدون اشتراكات أو رسوم
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[#CFC7B7]">
          <a href="#grades" className="hover:text-[#E4CA88]">
            الصفوف الأزهرية
          </a>
          <a href="#videos" className="hover:text-[#E4CA88]">
            الدروس
          </a>
          <a href="#ask-teacher" className="hover:text-[#E4CA88]">
            اسأل المستر
          </a>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[#E4CA88] hover:underline"
          >
            <span>فيسبوك الأستاذ محمد المهر</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
