'use client';

import { useParams } from 'next/navigation';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';

const NAMES = {
  curator: ['Кураторство', 'Даша'],
  course: ['Навчання', 'план'],
  behance: ['Behance', 'кейси'],
  linkedin: ['LinkedIn', 'пости'],
  dribbble: ['Dribbble', 'shots'],
  pinterest: ['Pinterest', 'refs'],
  site: ['Мій сайт', 'soon'],
  consult: ['Консультації', 'soon'],
  guide: ['Гайд', 'soon'],
  today: ['Сьогодні', 'tasks'],
  goal: ['Ціль', '5K'],
  storytelling: ['Сторітеллінг', 'stories'],
  'ig-stats': ['Статистика', 'inst'],
  threads: ['Threads', 'posts'],
  finance: ['Фінанси', 'money']
};

export default function Soon() {
  const { slug } = useParams();
  const [title, serif] = NAMES[slug] || ['Скоро', 'soon'];
  return (
    <Shell>
      <Banner crumb={title} title={title} serif={serif} />
      <div className="card empty">Цей розділ зберемо в наступних версіях порталу.</div>
    </Shell>
  );
}
