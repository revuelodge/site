/* Revue Lodge & Accommodation — Static Content & Localization */
(function (global) {
  'use strict';

  var BASE_PREFIX =
    (typeof document !== 'undefined' && document.documentElement.getAttribute('data-base')) || '';

  function assetUrl(relPath) {
    if (!relPath) return relPath;
    if (/^(https?:|data:|\/)/.test(relPath)) return relPath;
    return BASE_PREFIX + relPath;
  }

  var COPY = {
    en: {
      nav: {
        suites: 'Suites',
        gallery: 'Gallery',
        rates: 'Rates',
        location: 'Location',
        portal: 'Portal',
        bookStay: 'Book Stay',
      },
      hero: {
        eyebrow: 'Bairro Nhiuane, Ferroviário · 2 min from Praia do Ferroviário',
        title: 'A quiet coastal refuge built for unhurried rest.',
        subtitle:
          'Minimalist private suites, an illuminated courtyard pool, sunlit pergola verandas, and fresh daily breakfast just steps from the Ferroviário shoreline.',
        previewLabel: 'Select Room to Preview',
        primaryCta: 'Reserve Your Suite',
        secondaryCta: 'Check Live Calendar',
        meta: 'Suites from 10.250 MT / night · 2-night minimum stay · Direct WhatsApp checkout',
        photoCaption: 'Poolside Veranda Suites · Bairro Nhiuane, Ferroviário',
        highlights: [
          {
            label: 'Nightly Suite Rates',
            value: 'From 10.250 MT',
            note: '2-night min · Varies by suite & dates',
          },
          {
            label: 'Daily Breakfast',
            value: '400 MZN / person',
            note: 'Freshly made · Includes Halal',
          },
          {
            label: 'Coastal Access',
            value: '2 min walk',
            note: 'To Praia do Ferroviário',
          },
          {
            label: 'Direct Checkout',
            value: 'WhatsApp + Email',
            note: 'Instant PDF & email confirmation',
          },
        ],
      },
      booking: {
        eyebrow: 'Dynamic Pricing & Direct Checkout',
        heading: 'Live Availability & Booking',
        subheading:
          'Select your suite and dates directly on the calendar. Nightly rates adapt dynamically to seasonal and occupancy demand.',
        minStayNotice: 'Minimum stay of 2 consecutive nights applies to all reservations.',
        breakfastDetails:
          'Sliced bread (toasted or plain), coffee or tea, 2 eggs (scrambled or fried), Halal sausages.',
        privacyRequired:
          'I agree to Revue Lodge using my details to reserve and confirm this stay.',
        privacyEmails: 'Send automated booking confirmation email & receipt.',
        privacyLoyalty: 'Enroll or update my Revue Circle loyalty points balance.',
        confirmBtn: 'Confirm & Pay on WhatsApp',
      },
    },
    pt: {
      nav: {
        suites: 'Suites',
        gallery: 'Galeria',
        rates: 'Tarifas',
        location: 'Localização',
        portal: 'Portal',
        bookStay: 'Reservar',
      },
      hero: {
        eyebrow: 'Bairro Nhiuane, Ferroviário · A 2 min da Praia do Ferroviário',
        title: 'Um refúgio acolhedor pensado para o seu conforto e descanso.',
        subtitle:
          'Quartos confortáveis e aconchegantes, piscina iluminada, espaços de lazer sob pérgola e pequeno-almoço diário num ambiente privado, tranquilo e seguro.',
        previewLabel: 'Escolher Suite para Pré-visualizar',
        primaryCta: 'Reservar Suite',
        secondaryCta: 'Ver Disponibilidade',
        meta: 'Suites desde 10.250 MT / noite · Estadia mínima de 2 noites · Pagamento via WhatsApp',
        photoCaption: 'Suites Varanda da Piscina · Bairro Nhiuane, Ferroviário',
        highlights: [
          {
            label: 'Tarifas por Noite',
            value: 'Desde 10.250 MT',
            note: 'Mín. 2 noites · Varia por suite e época',
          },
          {
            label: 'Pequeno-Almoço',
            value: '400 MZN / pessoa',
            note: 'Preparado na hora · Inclui Halal',
          },
          {
            label: 'Praia Próxima',
            value: '2 min a pé',
            note: 'Praia do Ferroviário',
          },
          {
            label: 'Reserva Direta',
            value: 'WhatsApp + E-mail',
            note: 'Confirmação automática em PDF',
          },
        ],
      },
      booking: {
        eyebrow: 'Motor de Preço Dinâmico & WhatsApp',
        heading: 'Disponibilidade em Tempo Real & Reserva',
        subheading:
          'Escolha a suite e as datas diretamente no calendário. As tarifas ajustam-se dinamicamente à ocupação e época.',
        minStayNotice: 'Estadia mínima obrigatória de 2 noites consecutivas.',
        breakfastDetails:
          'Pão de forma (torrado ou não), café ou chá, 2 ovos (mexidos ou estrelados), salsichas Halal.',
        privacyRequired:
          'Concordo que o Revue Lodge utilize os meus dados para confirmar esta estadia.',
        privacyEmails: 'Receber e-mail automático de confirmação da reserva.',
        privacyLoyalty: 'Acumular pontos no programa Revue Circle.',
        confirmBtn: 'Confirmar & Pagar no WhatsApp',
      },
    },
  };

  var DEFAULT_PRICING_RULES = {
    baseSpecialRateMzn: 10250,
    breakfastPerPersonMzn: 400,
    minNights: 2,
    weekendPremiumPct: 6,
    lowOccupancyDiscountPct: 5,
    highOccupancySurgePct: 12,
    peakOccupancySurgePct: 20,
    festiveSeasonPct: 18,
    easterSeasonPct: 10,
    winterDrySeasonPct: 8,
    longStayDiscountPct: 5,
    longStayMinNights: 5,
  };

  var INITIAL_SUITES = [
    {
      id: 'poolside-veranda',
      name: 'Poolside Veranda Suite',
      namePt: 'Suite Varanda da Piscina',
      tagline: 'Direct pool deck access & evening lantern terrace',
      taglinePt: 'Acesso direto à piscina e terraço privativo',
      description:
        'Minimalist coastal suite opening straight onto the illuminated swimming pool deck with a private shaded veranda and queen-size comfort.',
      descriptionPt:
        'Suite minimalista com acesso direto à piscina iluminada, varanda privativa coberta e cama queen-size de elevado conforto.',
      baseRateMzn: 10250,
      maxGuests: 2,
      sizeSqm: 34,
      imageUrl: assetUrl('images/lodge-pool-night.jpg'),
      amenities: [
        'Direct pool access',
        'Private shaded veranda',
        'Split-unit climate control',
        'High-speed fiber Wi-Fi',
        'Walk-in rain shower',
        '24h gated security',
      ],
      amenitiesPt: [
        'Acesso direto à piscina',
        'Varanda privativa',
        'Ar condicionado silencioso',
        'Wi-Fi fibra ótica',
        'Duche efeito chuva',
        'Segurança 24h',
      ],
    },
    {
      id: 'coastal-double',
      name: 'Minimalist Coastal Suite',
      namePt: 'Suite Costeira Minimalista',
      tagline: 'Warm timber finishes, upholstered headboard & quiet comfort',
      taglinePt: 'Acabamentos em madeira nobre e tranquilidade absoluta',
      description:
        'Thoughtfully proportioned double suite featuring soft indirect pendant lighting, warm timber nightstands, and serene acoustic privacy.',
      descriptionPt:
        'Suite dupla cuidadosamente desenhada com iluminação indireta suave, mesas de cabeceira em madeira e isolamento acústico.',
      baseRateMzn: 10250,
      maxGuests: 2,
      sizeSqm: 32,
      imageUrl: assetUrl('images/lodge-suite-bedroom.jpg'),
      amenities: [
        'Acoustic-insulated walls',
        'Warm bedside pendant lamps',
        'Split-unit climate control',
        'High-speed fiber Wi-Fi',
        'In-room coffee & tea tray',
        'Daily housekeeping',
      ],
      amenitiesPt: [
        'Isolamento acústico',
        'Iluminação ambiente de cabeceira',
        'Ar condicionado silencioso',
        'Wi-Fi fibra ótica',
        'Chá e café no quarto',
        'Limpeza diária',
      ],
    },
    {
      id: 'pergola-terrace',
      name: 'Pergola Terrace Suite',
      namePt: 'Suite Terraço Pérgola',
      tagline: 'Sunlit wrought-iron bistro patio overlooking the pool',
      taglinePt: 'Pátio ensolarado sob pérgola com vista para a piscina',
      description:
        'Floor-to-ceiling sliding glass doors connect your calm bedroom interior to a sunlit pergola terrace ideal for morning breakfast and coastal breezes.',
      descriptionPt:
        'Portas de vidro deslizantes ligam o quarto ao terraço coberto por pérgola, ideal para o pequeno-almoço ao ar livre.',
      baseRateMzn: 11250,
      maxGuests: 2,
      sizeSqm: 38,
      imageUrl: assetUrl('images/lodge-veranda-day.jpg'),
      amenities: [
        'Private bistro dining set',
        'Floor-to-ceiling glass sliders',
        'Dedicated laptop workspace',
        'High-speed fiber Wi-Fi',
        'Minibar fridge',
        'Pool & garden vista',
      ],
      amenitiesPt: [
        'Mesa bistrô privativa',
        'Portas de vidro panorâmicas',
        'Secretária para trabalho',
        'Wi-Fi fibra ótica',
        'Minibar',
        'Vista piscina e jardim',
      ],
    },
    {
      id: 'nhiuane-family',
      name: 'Nhiuane Palm Wing',
      namePt: 'Ala Palmeiral de Nhiuane',
      tagline: 'Spacious corner sanctuary 2 minutes from Praia do Ferroviário',
      taglinePt: 'Refúgio amplo a 2 minutos da Praia do Ferroviário',
      description:
        'Our largest corner suite designed for extended coastal stays or small families, with a lounge alcove, private entrance, and garden palm canopy.',
      descriptionPt:
        'A nossa suite mais espaçosa para estadias prolongadas ou pequenas famílias, com zona de estar e vista para as palmeiras.',
      baseRateMzn: 12400,
      maxGuests: 3,
      sizeSqm: 44,
      imageUrl: assetUrl('images/lodge-palms.jpg'),
      amenities: [
        'Lounge daybed for 3rd guest',
        'Private courtyard entry',
        'Split-unit climate control',
        'High-speed fiber Wi-Fi',
        'Complimentary beach towels',
        '24h gated security',
      ],
      amenitiesPt: [
        'Sofá-cama para 3.º hóspede',
        'Entrada privativa pelo jardim',
        'Ar condicionado silencioso',
        'Wi-Fi fibra ótica',
        'Toalhas de praia incluídas',
        'Segurança 24h',
      ],
    },
  ];

  var GALLERY_ITEMS = [
    {
      id: 'pool-night',
      category: 'pool',
      imageUrl: assetUrl('images/lodge-pool-night.jpg'),
      title: 'Illuminated Courtyard Pool & Gabled Suites',
      titlePt: 'Piscina Iluminada e Suites Privativas',
      caption: 'Warm veranda lanterns and stepping-stone walkways framing the evening pool deck.',
      captionPt: 'Candeeiros de varanda e passadiço em pedra junto à piscina ao entardecer.',
      aspectClass: 'aspect-16-10',
      spanClass: 'span-7',
    },
    {
      id: 'suite-bedroom',
      category: 'suites',
      imageUrl: assetUrl('images/lodge-suite-bedroom.jpg'),
      title: 'Minimalist Queen Bedroom',
      titlePt: 'Quarto Queen Minimalista',
      caption: 'Upholstered headboard, crisp white linens, warm timber nightstands, and soft pendant lights.',
      captionPt: 'Cabeceira estofada, roupa branca de algodão, madeira natural e iluminação acolhedora.',
      aspectClass: 'aspect-4-3',
      spanClass: 'span-5',
    },
    {
      id: 'veranda-day',
      category: 'pool',
      imageUrl: assetUrl('images/lodge-veranda-day.jpg'),
      title: 'Sunlit Pergola Terrace & Bistro Seating',
      titlePt: 'Terraço Ensolarado sob Pérgola',
      caption: 'Private shaded terrace with wrought-iron bistro table overlooking the courtyard pool.',
      captionPt: 'Terraço coberto com mesa bistrô e portas deslizantes viradas para a piscina.',
      aspectClass: 'aspect-4-5',
      spanClass: 'span-5',
    },
    {
      id: 'coastal-palms',
      category: 'grounds',
      imageUrl: assetUrl('images/lodge-palms.jpg'),
      title: 'Bairro Nhiuane Palm Canopy',
      titlePt: 'Palmeiral do Bairro Nhiuane',
      caption: 'Coastal breeze and palm shade just two minutes on foot from Praia do Ferroviário.',
      captionPt: 'Brisa costeira e sombra de palmeiras a dois minutos a pé da Praia do Ferroviário.',
      aspectClass: 'aspect-4-5',
      spanClass: 'span-4',
    },
    {
      id: 'architectural-detail',
      category: 'grounds',
      imageUrl: null,
      title: 'Coastal Architecture & Tranquility Standard',
      titlePt: 'Arquitetura Costeira e Tranquilidade',
      caption:
        'Every suite faces the private inner courtyard for acoustic calm, gated security, and uninterrupted rest after sunset.',
      captionPt:
        'Todas as suites estão voltadas para o pátio interior privativo, garantindo calma acústica, segurança 24h e descanso.',
      aspectClass: 'aspect-4-5',
      spanClass: 'span-3',
    },
  ];

  var INITIAL_TESTIMONIALS = [
    {
      id: 't1',
      guestName: 'Mariana Cossa',
      role: 'Regional Project Lead',
      origin: 'Beira · 4-night stay',
      stayInfo: 'Poolside Veranda Suite',
      quote:
        'Booked three minutes before boarding in Beira via WhatsApp and received my confirmation email right away. Walking to Praia do Ferroviário at sunrise and returning to a quiet, spotless veranda made my work trip feel like a coastal retreat.',
      quotePt:
        'Reservei pelo WhatsApp antes do voo e recebi o e-mail de confirmação imediatamente. Caminhar até à Praia do Ferroviário ao nascer do sol e regressar a uma varanda tranquila fez toda a diferença.',
      outcomeMetric: '4 nights · Confirmed in 4 min via WhatsApp',
    },
    {
      id: 't2',
      guestName: 'Henrique & Sofia Tavares',
      role: 'Architects',
      origin: 'Johannesburg · 5-night stay',
      stayInfo: 'Pergola Terrace Suite',
      quote:
        'We stayed during the coastal long weekend after seeing the minimum 2-night rate. The Halal breakfast on the pergola terrace, strict 23:30 visitor policy, and crystal-clean pool gave us genuine rest without resort noise.',
      quotePt:
        'Ficámos 5 noites aproveitando a tarifa especial. O pequeno-almoço Halal na varanda, o controlo rigoroso de tranquilidade e a piscina impecável garantiram descanso verdadeiro.',
      outcomeMetric: '5 nights · Saved 5% long-stay + Member rate',
    },
    {
      id: 't3',
      guestName: 'Tariq Hassane',
      role: 'Marine Logistics Consultant',
      origin: 'Nacala · 3rd returning visit',
      stayInfo: 'Minimalist Coastal Suite',
      quote:
        'As a returning Revue Circle member, my 5% loyalty rate applied automatically on my third trip to Maputo. Reliable fiber Wi-Fi, safe gated parking, and two minutes to the beach make it my regular base.',
      quotePt:
        'Como membro regressado do Revue Circle, o desconto de fidelidade aplicou-se automaticamente na minha terceira viagem a Maputo. Wi-Fi fiável e segurança 24h.',
      outcomeMetric: '3 stays · 1,140 Revue Circle pts earned',
    },
  ];

  var LANDMARKS = [
    {
      id: 'lodge',
      name: 'Revue Lodge & Accommodation',
      namePt: 'Revue Lodge & Accommodation',
      distance: '0 m · Check-in Desk',
      detail: 'Bairro Nhiuane, Ferroviário (after Rua da Mesquita)',
      detailPt: 'Bairro Nhiuane, Ferroviário (após a Rua da Mesquita)',
      lat: -25.8968,
      lng: 32.6426,
      isPrimary: true,
    },
    {
      id: 'beach',
      name: 'Praia do Ferroviário',
      namePt: 'Praia do Ferroviário',
      distance: '2 min walk · 180 m',
      detail: 'Morning walks, shoreline breeze & coastal cafes',
      detailPt: 'Caminhadas matinais à beira-mar a 2 minutos',
      lat: -25.8955,
      lng: 32.6448,
    },
    {
      id: 'mesquita',
      name: 'Rua da Mesquita Junction',
      namePt: 'Cruzamento Rua da Mesquita',
      distance: '1 min drive · 350 m',
      detail: 'Main neighborhood turnoff guiding straight to the lodge gate',
      detailPt: 'Referência principal de acesso ao portão do lodge',
      lat: -25.8982,
      lng: 32.6398,
    },
    {
      id: 'costa',
      name: 'Costa do Sol Promenade',
      namePt: 'Marginal da Costa do Sol',
      distance: '6 min drive · 3.4 km',
      detail: 'Seafood restaurants, fish market & oceanfront promenade',
      detailPt: 'Restaurantes de marisco e avenida marginal',
      lat: -25.9154,
      lng: 32.6335,
    },
  ];

  var BREAKFAST_MENU = {
    en: [
      'Sliced bread (toasted or plain)',
      'Fresh coffee or tea',
      '2 eggs (scrambled or fried)',
      'Halal sausages',
    ],
    pt: [
      'Pão de forma, torrado ou não',
      'Café ou chá',
      '2 ovos, mexidos ou estrelados',
      'Salsichas Halal',
    ],
  };

  var HOUSE_RULES = {
    en: [
      'Occupancy must strictly respect the reservation to guarantee tranquility for all guests.',
      'Visitors are welcome until 23:30; overnight stays are exclusively for registered guests.',
      'Standard minimum stay is 2 consecutive nights across all suites.',
    ],
    pt: [
      'Para garantir a tranquilidade de todos, a lotação deve respeitar estritamente a reserva.',
      'Visitantes são bem-vindos até às 23:30, sendo a pernoita exclusiva para hóspedes registados.',
      'A estadia mínima padrão é de 2 noites consecutivas em todas as suites.',
    ],
  };

  global.RevueData = {
    WHATSAPP_NUMBER: '258827057332',
    WHATSAPP_DISPLAY: '+258 82 705 7332',
    assetUrl: assetUrl,
    COPY: COPY,
    DEFAULT_PRICING_RULES: DEFAULT_PRICING_RULES,
    INITIAL_SUITES: INITIAL_SUITES,
    GALLERY_ITEMS: GALLERY_ITEMS,
    INITIAL_TESTIMONIALS: INITIAL_TESTIMONIALS,
    LANDMARKS: LANDMARKS,
    BREAKFAST_MENU: BREAKFAST_MENU,
    HOUSE_RULES: HOUSE_RULES,
  };
})(window);
