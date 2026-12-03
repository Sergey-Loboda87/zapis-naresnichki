export interface Service {
  slug: string
  title: string
  description: string
  price: number
  durationMin: number
  photoUrl: string
}

export const services: Service[] = [
  {
    slug: 'classic',
    title: 'Классика',
    description:
      'Одна искусственная ресница на каждую натуральную. Аккуратный, естественный взгляд без перегруза.',
    price: 2300,
    durationMin: 120,
    photoUrl: '/images/services/classic.jpg',
  },
  {
    slug: 'volume-1-5d',
    title: '1,5D объём',
    description:
      'Полтора волоска на натуральную ресницу — мягкое уплотнение и лёгкий объём.',
    price: 2500,
    durationMin: 150,
    photoUrl: '/images/services/volume-1-5d.jpg',
  },
  {
    slug: 'volume-2d',
    title: '2D объём',
    description:
      'Два волоска на ресницу. Выразительный объём, который остаётся естественным.',
    price: 2800,
    durationMin: 180,
    photoUrl: '/images/services/volume-2d.jpg',
  },
  {
    slug: 'volume-2-5d',
    title: '2,5D объём',
    description:
      'Промежуточный объём между 2D и 3D — плотнее и заметнее, но без эффекта «кукольных» ресниц.',
    price: 3000,
    durationMin: 210,
    photoUrl: '/images/services/volume-2-5d.jpg',
  },
  {
    slug: 'volume-3d',
    title: '3D объём',
    description:
      'Три волоска на ресницу. Максимальная выразительность для фото, сцены и особых случаев.',
    price: 3100,
    durationMin: 240,
    photoUrl: '/images/services/volume-3d.jpg',
  },
  {
    slug: 'lamination',
    title: 'Ламинирование ресниц',
    description:
      'Изгиб, питание и укладка натуральных ресниц без наращивания.',
    price: 1800,
    durationMin: 60,
    photoUrl: '/images/services/lamination.jpg',
  },
  {
    slug: 'removal',
    title: 'Снятие ресниц',
    description:
      'Аккуратное снятие ресниц, в том числе после другого мастера.',
    price: 500,
    durationMin: 30,
    photoUrl: '/images/services/removal.jpg',
  },
]

export function getServiceBySlug(slug: string | undefined) {
  return services.find((service) => service.slug === slug)
}
