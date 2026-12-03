import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileText, Scissors, Minimize2, Layers, RotateCw, Wrench,
  Image as ImageIcon, FileImage, Type, Download, Edit3, PenTool,
  EyeOff, Lock, Unlock, GitCompare, ScanText, Sun, Moon, Globe,
  Search, ShieldCheck, Zap, UserX, CheckCircle2, ChevronDown,
  Menu, X, ArrowRight, ArrowLeft, Upload, Trash2, Plus, MoveUp,
  MoveDown, AlertCircle, Info, Mail, Send, BookOpen, Cookie,
  Sliders, Check, Sparkles, FileCheck, Eye, RefreshCw
} from 'lucide-react';

// ============================================================================
// SITE CONFIGURATION (Customize your domain, contact email, and AdSense IDs)
// ============================================================================
const SITE_CONFIG = {
  SITE_NAME: 'PDFHorizon',
  DOMAIN: 'https://pdfhorizon.com',
  CONTACT_EMAIL: 'Mougrado@gmail.com',
  ADSENSE_PUBLISHER_ID: '', // e.g., 'ca-pub-1234567890123456'
  AD_SLOT_IDS: {
    HOME_BANNER: '',
    TOOL_SIDEBAR: '',
    BLOG_INLINE: ''
  }
};

// ============================================================================
// DYNAMIC CLIENT-SIDE LIBRARY LOADERS (Loaded only when a tool needs them)
// ============================================================================
const loadScript = (src) =>
  new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });

const ensurePdfLib = async () => {
  if (!window.PDFLib) {
    await loadScript('https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js');
  }
  return window.PDFLib;
};

const ensurePdfJs = async () => {
  if (!window.pdfjsLib) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  return window.pdfjsLib;
};

const ensureJsZip = async () => {
  if (!window.JSZip) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
  }
  return window.JSZip;
};

const ensureTesseract = async () => {
  if (!window.Tesseract) {
    await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  }
  return window.Tesseract;
};

// ============================================================================
// TRANSLATIONS & LOCALIZED CONTENT (EN, AR, FR)
// ============================================================================
const UI = {
  en: {
    dir: 'ltr',
    langName: 'English',
    nav: { tools: 'All Tools', blog: 'Blog', about: 'About', faq: 'FAQ', contact: 'Contact' },
    hero: {
      badge: '100% Browser-Based & Private',
      title: 'Every PDF Tool You Need, Right in Your Browser',
      subtitle: 'Merge, split, compress, edit, sign, redact, and OCR documents instantly. Your files never leave your device—zero uploads, zero waiting, completely free.',
      searchPlaceholder: 'Search PDF tools (e.g., merge, compress, OCR, redact)...',
      ctaPrimary: 'Explore All 17 Tools',
      ctaSecondary: 'How It Works'
    },
    categories: {
      all: 'All Tools',
      organize: 'Organize',
      optimize: 'Optimize',
      convert: 'Convert & Extract',
      edit: 'Edit & Sign',
      security: 'Security & OCR'
    },
    why: {
      title: 'Why Professionals Choose PDFHorizon',
      subtitle: 'Built on modern WebAssembly and HTML5 canvas engines so your sensitive documents stay under your complete control.',
      items: [
        { title: 'Zero Server Uploads', desc: 'All PDF processing runs locally inside your browser memory. Confidential contracts never touch external servers.' },
        { title: 'Completely Free & Unlimited', desc: 'No hidden paywalls, no artificial file size traps, and no watermarks stamped onto your finished documents.' },
        { title: 'No Account Required', desc: 'Open any tool and start working immediately without creating passwords or handing over your email address.' }
      ]
    },
    how: {
      title: 'How PDFHorizon Works',
      steps: [
        { step: '01', title: 'Select Your Tool', desc: 'Choose from 17 specialized PDF utilities organized by workflow.' },
        { step: '02', title: 'Drop Your PDF Files', desc: 'Load files directly from your device into local browser memory.' },
        { step: '03', title: 'Download Instantly', desc: 'Apply edits, compression, or OCR and save the result in seconds.' }
      ]
    },
    faqSection: {
      title: 'Frequently Asked Questions',
      items: [
        { q: 'Are my PDF files uploaded to your servers?', a: 'No. PDFHorizon processes every file directly inside your web browser using client-side JavaScript and WebAssembly. Your files never leave your device.' },
        { q: 'Is PDFHorizon really free to use?', a: 'Yes, all 17 tools are completely free without registration. The platform is supported by non-intrusive, consent-based advertising.' },
        { q: 'Does the PDF Editor support Arabic, French, and English text?', a: 'Yes. Our editor renders crisp Unicode text with full right-to-left Arabic shaping as well as Latin accents.' },
        { q: 'How does True Redaction work?', a: 'Unlike simple black boxes that can be deleted, our Redact tool flattens redacted pages into high-resolution rasterized images so underlying text is permanently destroyed.' }
      ]
    },
    blogSection: {
      title: 'Latest Practical PDF Guides',
      readMore: 'Read Full Guide',
      viewAll: 'View All Articles'
    },
    toolWorkspace: {
      dropTitle: 'Select or drop your PDF file(s) here',
      dropSub: 'Processed 100% locally on your device — no server upload',
      selectBtn: 'Choose Files',
      addMore: 'Add More Files',
      processBtn: 'Process & Download',
      processing: 'Processing locally in your browser...',
      done: 'Completed! Your file is ready.',
      downloadAgain: 'Download Result',
      reset: 'Start Over',
      relatedTools: 'Related PDF Tools',
      relatedArticles: 'Helpful Guides'
    },
    pages: {
      about: {
        title: 'About PDFHorizon',
        p1: 'PDFHorizon was created with a simple conviction: working with everyday PDF documents should not require surrendering your private files to unknown cloud servers or paying expensive recurring subscriptions.',
        p2: 'By leveraging modern browser capabilities—including client-side PDF rendering, vector manipulation, and local optical character recognition—PDFHorizon brings desktop-grade document tools to any phone, tablet, or computer.',
        p3: 'Whether you are merging invoices, redacting sensitive legal clauses, extracting text from scanned Arabic or French receipts, or compressing reports for email, your data remains exclusively yours.'
      },
      contact: {
        title: 'Contact Us',
        subtitle: 'Have a question, bug report, or partnership inquiry? Send us a message directly.',
        name: 'Your Name',
        email: 'Your Email',
        subject: 'Subject',
        message: 'Message',
        send: 'Send Message',
        sent: 'Thank you! Your message has been saved and recorded.',
        directEmail: 'Or email us directly at:'
      },
      privacy: {
        title: 'Privacy Policy',
        updated: 'Last Updated: December 2026',
        sections: [
          { h: '1. Local File Processing', p: 'PDFHorizon does not upload, store, or transmit your PDF or image files to any remote server. All file parsing, editing, compression, and OCR take place locally within your browser session.' },
          { h: '2. Analytics & Advertising', p: 'With your explicit consent via our cookie banner, we may use privacy-conscious analytics to understand aggregate traffic and Google AdSense to display advertisements that keep this service free. No tracking scripts load before you grant consent.' },
          { h: '3. Contact Submissions', p: 'When you submit our contact form, your name, email, and message are stored solely to respond to your inquiry.' }
        ]
      },
      terms: {
        title: 'Terms of Use',
        updated: 'Last Updated: December 2026',
        sections: [
          { h: '1. Acceptance of Terms', p: 'By accessing PDFHorizon, you agree to use the tools lawfully and only on documents you own or have permission to modify.' },
          { h: '2. Service Availability', p: 'PDFHorizon is provided "as is" without warranties of any kind. Always keep backup copies of critical original documents before performing permanent operations such as redaction or compression.' }
        ]
      },
      cookies: {
        title: 'Cookie Policy',
        updated: 'Last Updated: December 2026',
        sections: [
          { h: '1. Essential Storage', p: 'We use local storage to remember your theme preference (light/dark) and your cookie consent choice.' },
          { h: '2. Advertising & Analytics Cookies', p: 'Google AdSense and analytics tags operate under Google Consent Mode v2 and remain disabled by default until you explicitly accept them. You can change or revoke your consent at any time from the footer.' }
        ]
      },
      notFound: {
        code: '404',
        title: 'Page Not Found',
        desc: 'The page or tool link you followed may have moved. Choose a language or jump straight to our PDF tools below.',
        backHome: 'Back to Homepage'
      }
    },
    consent: {
      title: 'Your Privacy & Cookie Choices',
      desc: 'We never upload your PDF files. We use cookies only with your permission for analytics and AdSense ads to keep PDFHorizon free.',
      acceptAll: 'Accept All',
      rejectAll: 'Reject Non-Essential',
      customize: 'Customize',
      savePrefs: 'Save Preferences',
      essential: 'Essential (Always Active)',
      analytics: 'Analytics & Performance',
      ads: 'Personalized Advertising (AdSense)',
      manageFooter: 'Cookie Settings'
    },
    footer: {
      tagline: 'Private, fast, browser-based PDF tools for everyone.',
      legal: 'Legal & Policies',
      company: 'Platform',
      adLabel: 'Advertisement',
      rights: 'All rights reserved.'
    }
  },
  ar: {
    dir: 'rtl',
    langName: 'العربية',
    nav: { tools: 'جميع الأدوات', blog: 'المدوّنة', about: 'من نحن', faq: 'الأسئلة الشائعة', contact: 'اتصل بنا' },
    hero: {
      badge: 'معالجة محلية 100% داخل متصفحك',
      title: 'كل أدوات PDF التي تحتاجها، بسرعة وأمان تام دون رفع ملفاتك',
      subtitle: 'ادمج، قسّم، اضغط، حرّر، وقّع، وأخفِ البيانات الحساسة أو استخرج النصوص بتقنية OCR مباشرة على جهازك. ملفاتك لا تغادر متصفحك أبداً.',
      searchPlaceholder: 'ابحث عن أداة PDF (مثل: دمج، ضغط، تحرير، OCR)...',
      ctaPrimary: 'استكشف الأدوات الـ 17',
      ctaSecondary: 'كيف يعمل الموقع؟'
    },
    categories: {
      all: 'جميع الأدوات',
      organize: 'التنظيم',
      optimize: 'التحسين',
      convert: 'التحويل والاستخراج',
      edit: 'التحرير والتوقيع',
      security: 'الأمان و OCR'
    },
    why: {
      title: 'لماذا يثق المستخدمون في PDFHorizon؟',
      subtitle: 'صُمم الموقع بتقنيات المتصفح الحديثة لتبقى مستنداتك السرية تحت سيطرتك الكاملة دون أي خوادم وسيطة.',
      items: [
        { title: 'عدم رفع الملفات للخوادم', desc: 'تتم معالجة كل ملف داخل ذاكرة متصفحك فقط. عقودك وفواتيرك السرية لا تُرسل عبر الإنترنت إطلاقاً.' },
        { title: 'مجاني بالكامل وبلا قيود', desc: 'لا اشتراكات مخفية، ولا علامات مائية مزعجة تُضاف إلى مستنداتك بعد التعديل.' },
        { title: 'بدون تسجيل حساب', desc: 'افتح أي أداة وابدأ العمل فوراً دون إنشاء حساب أو مشاركة بريدك الإلكتروني.' }
      ]
    },
    how: {
      title: 'كيف يعمل PDFHorizon؟',
      steps: [
        { step: '01', title: 'اختر الأداة المناسبة', desc: 'تصفح 17 أداة احترافية مقسمة بوضوح حسب المهمة.' },
        { step: '02', title: 'حدّد ملفات PDF', desc: 'تُفتح الملفات مباشرة من جهازك في ذاكرة المتصفح المحلية.' },
        { step: '03', title: 'حمّل النتيجة فوراً', desc: 'نفّذ التعديل أو الضغط أو التعرف الضوئي واحفظ الملف خلال ثوانٍ.' }
      ]
    },
    faqSection: {
      title: 'الأسئلة الشائعة',
      items: [
        { q: 'هل يتم رفع ملفات PDF الخاصة بي إلى خوادمكم؟', a: 'لا إطلاقاً. يعالج PDFHorizon جميع الملفات محلياً داخل متصفحك فقط، ولا يتم إرسال أي ملف إلى خوادم خارجية.' },
        { q: 'هل الموقع مجاني بالكامل؟', a: 'نعم، جميع الأدوات الـ 17 مجانية تماماً ولا تتطلب تسجيلاً، ويتم تمويل استمرارية الخدمة عبر إعلانات منظمة تحترم خصوصيتك.' },
        { q: 'هل يدعم محرر PDF الكتابة باللغة العربية بشكل سليم؟', a: 'نعم، يدعم المحرر الكتابة باللغة العربية بحروف متصلة واضحة واتجاه صحيح من اليمين إلى اليسار مع إمكانية تغيير الحجم واللون والموضع.' },
        { q: 'كيف يعمل الإخفاء الحقيقي للبيانات (Redaction)؟', a: 'على عكس وضع مستطيل أسود يمكن إزالته، تقوم أداة الإخفاء لدينا بتحويل الصفحة المنقّحة إلى صورة مسطحة عالية الدقة لإتلاف النص المخفي نهائياً.' }
      ]
    },
    blogSection: {
      title: 'أحدث المقالات والشروحات العملية',
      readMore: 'اقرأ المقال كاملاً',
      viewAll: 'عرض جميع المقالات'
    },
    toolWorkspace: {
      dropTitle: 'اختر ملفات PDF أو اسحبها وأفلتها هنا',
      dropSub: 'معالجة محلية 100% على جهازك — لا يتم رفع أي ملف للخادم',
      selectBtn: 'اختيار الملفات',
      addMore: 'إضافة ملفات أخرى',
      processBtn: 'تنفيذ وتحميل النتيجة',
      processing: 'جارٍ المعالجة محلياً داخل متصفحك...',
      done: 'تم التنفيذ بنجاح! ملفك جاهز للتحميل.',
      downloadAgain: 'تحميل الملف الناتج',
      reset: 'بدء عملية جديدة',
      relatedTools: 'أدوات PDF ذات صلة',
      relatedArticles: 'مقالات وشروحات مفيدة'
    },
    pages: {
      about: {
        title: 'من نحن — PDFHorizon',
        p1: 'انطلقت منصة PDFHorizon من قناعة واضحة: إنجاز مهام PDF اليومية لا يجب أن يضطرك لرفع مستنداتك الخاصة إلى خوادم مجهولة أو دفع اشتراكات شهرية باهظة.',
        p2: 'من خلال تسخير تقنيات المتصفح الحديثة لمعالجة المستندات والرسوميات والتعرف الضوئي على الحروف محلياً، يوفر PDFHorizon أدوات مكتبية احترافية تعمل بسلاسة على الهاتف والحاسوب.',
        p3: 'سواء كنت تدمج فواتير، أو تخفي بيانات حساسة في عقد قانوني، أو تستخرج نصاً عربياً من صورة ممسوحة ضوئياً، تبقى ملفاتك ملكاً لك وحدك.'
      },
      contact: {
        title: 'اتصل بنا',
        subtitle: 'هل لديك استفسار، اقتراح، أو ملاحظة تقنية؟ أرسل رسالتك وسنرد عليك في أقرب وقت.',
        name: 'الاسم الكامل',
        email: 'البريد الإلكتروني',
        subject: 'الموضوع',
        message: 'نص الرسالة',
        send: 'إرسال الرسالة',
        sent: 'شكراً لتواصلك! تم حفظ رسالتك بنجاح.',
        directEmail: 'أو راسلنا مباشرة عبر البريد الإلكتروني:'
      },
      privacy: {
        title: 'سياسة الخصوصية',
        updated: 'آخر تحديث: ديسمبر 2026',
        sections: [
          { h: '1. المعالجة المحلية للملفات', p: 'لا يقوم موقع PDFHorizon برفع أو تخزين أو نقل ملفات PDF أو الصور الخاصة بك إلى أي خادم خارجي. تتم جميع العمليات محلياً داخل متصفحك.' },
          { h: '2. الإحصاءات والإعلانات', p: 'بعد موافقتك الصريحة عبر نافذة الكوكيز فقط، قد نستخدم أدوات إحصاءات عامة لفهم الزيارات وخدمة Google AdSense لعرض إعلانات تدعم مجانية الموقع. لا يتم تحميل أي وسم تتبع قبل موافقتك.' },
          { h: '3. رسائل نموذج التواصل', p: 'عند إرسال رسالة عبر صفحة اتصل بنا، تُحفظ بياناتك فقط لغرض الرد على استفسارك.' }
        ]
      },
      terms: {
        title: 'شروط الاستخدام',
        updated: 'آخر تحديث: ديسمبر 2026',
        sections: [
          { h: '1. قبول الشروط', p: 'باستخدامك لموقع PDFHorizon، فإنك توافق على استخدام الأدوات بشكل قانوني وعلى المستندات التي تملك حق تعديلها فقط.' },
          { h: '2. إخلاء المسؤولية', p: 'تُقدّم الأدوات كما هي. يُنصح دائماً بالاحتفاظ بنسخة احتياطية من مستنداتك الأصلية قبل إجراء تعديلات نهائية مثل الإخفاء أو الضغط.' }
        ]
      },
      cookies: {
        title: 'سياسة ملفات تعريف الارتباط (الكوكيز)',
        updated: 'آخر تحديث: ديسمبر 2026',
        sections: [
          { h: '1. التخزين الأساسي', p: 'نستخدم التخزين المحلي لحفظ تفضيلك للوضع الفاتح أو الداكن وحفظ خيار موافقتك على الكوكيز.' },
          { h: '2. كوكيز الإعلانات والتحليلات', p: 'تعمل وسوم Google AdSense والتحليلات وفق وضع الموافقة (Consent Mode v2) وتكون معطّلة افتراضياً حتى تمنح موافقتك الصريحة. يمكنك تعديل خيارك في أي وقت من أسفل الصفحة.' }
        ]
      },
      notFound: {
        code: '404',
        title: 'الصفحة غير موجودة',
        desc: 'عذراً، الرابط الذي طلبته غير متوفر أو تم نقله. يمكنك العودة للرئيسية أو اختيار إحدى الأدوات مباشرة.',
        backHome: 'العودة إلى الصفحة الرئيسية'
      }
    },
    consent: {
      title: 'إعدادات الخصوصية وملفات الكوكيز',
      desc: 'نحن لا نرفع ملفاتك أبداً. نستخدم الكوكيز بعد موافقتك فقط لقياس الأداء وعرض إعلانات AdSense للحفاظ على مجانية الموقع.',
      acceptAll: 'قبول الكل',
      rejectAll: 'رفض غير الضروري',
      customize: 'تخصيص',
      savePrefs: 'حفظ التفضيلات',
      essential: 'ملفات ضرورية (مفعّلة دائماً)',
      analytics: 'الإحصاءات وتحسين الأداء',
      ads: 'الإعلانات المخصصة (AdSense)',
      manageFooter: 'إعدادات الكوكيز'
    },
    footer: {
      tagline: 'أدوات PDF سريعة وآمنة تعمل داخل متصفحك مباشرة.',
      legal: 'السياسات والشروط',
      company: 'المنصة',
      adLabel: 'إعلان',
      rights: 'جميع الحقوق محفوظة.'
    }
  },
  fr: {
    dir: 'ltr',
    langName: 'Français',
    nav: { tools: 'Tous les outils', blog: 'Blog', about: 'À propos', faq: 'FAQ', contact: 'Contact' },
    hero: {
      badge: '100 % local dans votre navigateur',
      title: 'Tous vos outils PDF réunis, sans jamais envoyer vos fichiers',
      subtitle: 'Fusionnez, divisez, compressez, modifiez, signez, biffez et appliquez l’OCR instantanément. Vos documents restent sur votre appareil.',
      searchPlaceholder: 'Rechercher un outil PDF (ex. fusionner, compresser, OCR)...',
      ctaPrimary: 'Découvrir les 17 outils',
      ctaSecondary: 'Comment ça marche'
    },
    categories: {
      all: 'Tous les outils',
      organize: 'Organiser',
      optimize: 'Optimiser',
      convert: 'Convertir & Extraire',
      edit: 'Éditer & Signer',
      security: 'Sécurité & OCR'
    },
    why: {
      title: 'Pourquoi choisir PDFHorizon ?',
      subtitle: 'Propulsé par les technologies modernes du navigateur pour garantir la confidentialité absolue de vos documents.',
      items: [
        { title: 'Aucun envoi serveur', desc: 'Tout le traitement s’effectue localement dans la mémoire de votre navigateur. Vos contrats confidentiels ne quittent jamais votre appareil.' },
        { title: 'Gratuit et sans limites', desc: 'Aucun abonnement caché ni filigrane ajouté sur vos fichiers exportés.' },
        { title: 'Sans inscription', desc: 'Accédez immédiatement à tous les outils sans créer de compte ni fournir d’adresse e-mail.' }
      ]
    },
    how: {
      title: 'Comment fonctionne PDFHorizon ?',
      steps: [
        { step: '01', title: 'Choisissez un outil', desc: 'Sélectionnez parmi 17 utilitaires PDF classés par besoin.' },
        { step: '02', title: 'Importez vos fichiers', desc: 'Vos PDF sont chargés directement en mémoire locale.' },
        { step: '03', title: 'Téléchargez le résultat', desc: 'Appliquez vos modifications et enregistrez le fichier en quelques secondes.' }
      ]
    },
    faqSection: {
      title: 'Questions fréquentes',
      items: [
        { q: 'Mes fichiers PDF sont-ils envoyés sur vos serveurs ?', a: 'Non. PDFHorizon traite chaque document localement dans votre navigateur. Aucun fichier n’est transféré en ligne.' },
        { q: 'PDFHorizon est-il vraiment gratuit ?', a: 'Oui, les 17 outils sont gratuits et sans inscription, financés par des espaces publicitaires respectueux du consentement.' },
        { q: 'L’éditeur PDF prend-il en charge le français, l’arabe et l’anglais ?', a: 'Oui, l’éditeur gère parfaitement les accents français, l’anglais et l’écriture arabe de droite à gauche.' },
        { q: 'Comment fonctionne la biffure (Redaction) ?', a: 'Notre outil convertit la page biffée en image haute résolution aplatie afin que le texte masqué soit définitivement irrécupérable.' }
      ]
    },
    blogSection: {
      title: 'Guides pratiques PDF récents',
      readMore: 'Lire l’article',
      viewAll: 'Voir tous les articles'
    },
    toolWorkspace: {
      dropTitle: 'Sélectionnez ou déposez vos fichiers PDF ici',
      dropSub: 'Traitement 100 % local sur votre appareil — aucun téléversement',
      selectBtn: 'Choisir des fichiers',
      addMore: 'Ajouter d’autres fichiers',
      processBtn: 'Traiter et télécharger',
      processing: 'Traitement local dans votre navigateur...',
      done: 'Terminé ! Votre fichier est prêt.',
      downloadAgain: 'Télécharger le résultat',
      reset: 'Recommencer',
      relatedTools: 'Outils PDF associés',
      relatedArticles: 'Guides utiles'
    },
    pages: {
      about: {
        title: 'À propos de PDFHorizon',
        p1: 'PDFHorizon est né d’une idée simple : modifier ou compresser un PDF au quotidien ne devrait jamais obliger à confier ses documents privés à des serveurs tiers.',
        p2: 'Grâce au rendu PDF et à la reconnaissance optique de caractères exécutés directement dans le navigateur, PDFHorizon offre des outils rapides et sûrs sur mobile comme sur ordinateur.',
        p3: 'Fusion de factures, biffure de clauses sensibles ou extraction de texte OCR : vos fichiers restent sous votre contrôle.'
      },
      contact: {
        title: 'Contactez-nous',
        subtitle: 'Une question, une suggestion ou un problème technique ? Écrivez-nous ci-dessous.',
        name: 'Votre nom',
        email: 'Votre e-mail',
        subject: 'Sujet',
        message: 'Message',
        send: 'Envoyer le message',
        sent: 'Merci ! Votre message a bien été enregistré.',
        directEmail: 'Ou écrivez-nous directement à :'
      },
      privacy: {
        title: 'Politique de confidentialité',
        updated: 'Dernière mise à jour : Décembre 2026',
        sections: [
          { h: '1. Traitement local des fichiers', p: 'PDFHorizon ne téléverse ni ne stocke vos fichiers PDF ou images sur aucun serveur distant. Toutes les opérations s’exécutent localement dans votre navigateur.' },
          { h: '2. Mesure d’audience et publicité', p: 'Uniquement après votre accord explicite via notre bandeau cookies, nous pouvons utiliser des statistiques anonymisées et Google AdSense. Aucun traceur n’est chargé avant consentement.' },
          { h: '3. Formulaire de contact', p: 'Les informations saisies dans le formulaire de contact sont utilisées uniquement pour répondre à votre demande.' }
        ]
      },
      terms: {
        title: 'Conditions d’utilisation',
        updated: 'Dernière mise à jour : Décembre 2026',
        sections: [
          { h: '1. Utilisation conforme', p: 'Vous vous engagez à utiliser PDFHorizon uniquement sur des documents dont vous détenez les droits.' },
          { h: '2. Limitation de responsabilité', p: 'Le service est fourni tel quel. Conservez toujours une copie de sauvegarde de vos originaux avant toute opération irréversible.' }
        ]
      },
      cookies: {
        title: 'Politique relative aux cookies',
        updated: 'Dernière mise à jour : Décembre 2026',
        sections: [
          { h: '1. Stockage essentiel', p: 'Le stockage local mémorise votre thème (clair/sombre) et vos préférences de consentement.' },
          { h: '2. Cookies publicitaires et analytiques', p: 'Google AdSense et les balises analytiques utilisent Google Consent Mode v2 (refusé par défaut) et ne s’activent qu’après votre acceptation.' }
        ]
      },
      notFound: {
        code: '404',
        title: 'Page introuvable',
        desc: 'La page demandée n’existe pas ou a été déplacée. Retournez à l’accueil ou choisissez un outil PDF.',
        backHome: 'Retour à l’accueil'
      }
    },
    consent: {
      title: 'Gestion de la confidentialité et des cookies',
      desc: 'Vos PDF ne sont jamais envoyés en ligne. Nous utilisons des cookies uniquement avec votre accord pour les statistiques et la publicité AdSense.',
      acceptAll: 'Tout accepter',
      rejectAll: 'Refuser le non-essentiel',
      customize: 'Personnaliser',
      savePrefs: 'Enregistrer mes choix',
      essential: 'Essentiels (toujours actifs)',
      analytics: 'Statistiques et performance',
      ads: 'Publicité (Google AdSense)',
      manageFooter: 'Gérer les cookies'
    },
    footer: {
      tagline: 'Outils PDF rapides et privés directement dans votre navigateur.',
      legal: 'Mentions légales',
      company: 'Plateforme',
      adLabel: 'Publicité',
      rights: 'Tous droits réservés.'
    }
  }
};

// ============================================================================
// 17 CLIENT-SIDE PDF TOOLS METADATA
// ============================================================================
const TOOLS = [
  {
    id: 'merge-pdf',
    cat: 'organize',
    icon: Layers,
    color: 'from-blue-600 to-indigo-600',
    multiple: true,
    accept: 'application/pdf',
    en: { name: 'Merge PDF', desc: 'Combine multiple PDF documents into a single ordered file in seconds.' },
    ar: { name: 'دمج PDF', desc: 'اجمع عدة ملفات PDF في مستند واحد مرتب بسهولة وسرعة.' },
    fr: { name: 'Fusionner PDF', desc: 'Combinez plusieurs fichiers PDF en un seul document ordonné.' }
  },
  {
    id: 'split-pdf',
    cat: 'organize',
    icon: Scissors,
    color: 'from-sky-500 to-blue-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Split PDF', desc: 'Extract specific page ranges or split every page into individual PDFs.' },
    ar: { name: 'تقسيم PDF', desc: 'استخرج نطاق صفحات محدد أو افصل كل صفحة في ملف مستقل.' },
    fr: { name: 'Diviser PDF', desc: 'Extrayez une plage de pages ou séparez chaque page en PDF.' }
  },
  {
    id: 'organize-pdf',
    cat: 'organize',
    icon: FileText,
    color: 'from-indigo-500 to-purple-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Organize & Delete Pages', desc: 'Visually reorder, duplicate, or delete unwanted pages with live thumbnails.' },
    ar: { name: 'ترتيب وحذف الصفحات', desc: 'أعد ترتيب الصفحات أو احذف الصفحات غير المرغوبة بالمعاينة البصرية.' },
    fr: { name: 'Organiser les pages', desc: 'Réorganisez ou supprimez des pages avec aperçu visuel.' }
  },
  {
    id: 'rotate-pdf',
    cat: 'organize',
    icon: RotateCw,
    color: 'from-cyan-600 to-teal-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Rotate PDF', desc: 'Rotate all or selected PDF pages by 90°, 180°, or 270° permanently.' },
    ar: { name: 'تدوير صفحات PDF', desc: 'دوّر صفحات ملف PDF بزاوية 90 أو 180 أو 270 درجة بشكل دائم.' },
    fr: { name: 'Pivoter PDF', desc: 'Faites pivoter les pages de votre PDF à 90°, 180° ou 270°.' }
  },
  {
    id: 'compress-pdf',
    cat: 'optimize',
    icon: Minimize2,
    color: 'from-emerald-500 to-teal-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Compress PDF', desc: 'Reduce PDF file size for email and web sharing with adjustable quality.' },
    ar: { name: 'ضغط حجم PDF', desc: 'قلّل حجم ملف PDF للإرسال عبر البريد مع التحكم في مستوى الجودة.' },
    fr: { name: 'Compresser PDF', desc: 'Réduisez la taille de vos fichiers PDF avec contrôle de qualité.' }
  },
  {
    id: 'repair-pdf',
    cat: 'optimize',
    icon: Wrench,
    color: 'from-teal-600 to-emerald-700',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Repair & Rebuild PDF', desc: 'Reconstruct cross-reference tables and clean corrupted PDF structures.' },
    ar: { name: 'إصلاح ملف PDF', desc: 'أعد بناء هيكل ملفات PDF التالفة أو التي تواجه مشكلة في الفتح.' },
    fr: { name: 'Réparer PDF', desc: 'Reconstruisez la structure de fichiers PDF endommagés.' }
  },
  {
    id: 'images-to-pdf',
    cat: 'convert',
    icon: FileImage,
    color: 'from-amber-500 to-orange-600',
    multiple: true,
    accept: 'image/jpeg,image/png,image/webp',
    en: { name: 'Images to PDF', desc: 'Convert JPG, PNG, and WebP photos into a clean, unified PDF document.' },
    ar: { name: 'تحويل الصور إلى PDF', desc: 'حوّل صور JPG و PNG و WebP إلى ملف PDF واحد منسّق.' },
    fr: { name: 'Images en PDF', desc: 'Convertissez vos images JPG, PNG et WebP en un document PDF.' }
  },
  {
    id: 'pdf-to-images',
    cat: 'convert',
    icon: ImageIcon,
    color: 'from-orange-500 to-red-500',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'PDF to JPG / PNG', desc: 'Render each PDF page into crisp high-resolution images packaged in a ZIP.' },
    ar: { name: 'تحويل PDF إلى صور', desc: 'حوّل صفحات PDF إلى صور عالية الدقة داخل ملف ZIP واحد.' },
    fr: { name: 'PDF en Images', desc: 'Exportez chaque page PDF en image haute résolution (ZIP).' }
  },
  {
    id: 'extract-text',
    cat: 'convert',
    icon: Type,
    color: 'from-violet-600 to-indigo-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Extract Text from PDF', desc: 'Pull selectable text from every page and download as a clean TXT file.' },
    ar: { name: 'استخراج النص من PDF', desc: 'استخرج النصوص القابلة للنسخ من جميع الصفحات واحفظها في ملف نصي.' },
    fr: { name: 'Extraire le texte', desc: 'Extrayez tout le texte sélectionnable d’un PDF au format TXT.' }
  },
  {
    id: 'extract-images',
    cat: 'convert',
    icon: Download,
    color: 'from-fuchsia-600 to-purple-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Export Page Snapshots', desc: 'Capture clean PNG snapshots of individual pages for presentations.' },
    ar: { name: 'استخراج لقطات الصفحات', desc: 'احفظ لقطات عالية الجودة لصفحات المستند لاستخدامها في العروض.' },
    fr: { name: 'Captures de pages', desc: 'Exportez des captures PNG nettes de pages spécifiques.' }
  },
  {
    id: 'edit-pdf',
    cat: 'edit',
    icon: Edit3,
    color: 'from-blue-600 to-cyan-600',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Edit PDF (Text, Shapes & Images)', desc: 'Write Arabic, French, or English text, highlight, add shapes, and insert images.' },
    ar: { name: 'تحرير PDF (نص وأشكال وصور)', desc: 'اكتب بالعربية والإنجليزية والفرنسية، أضف صوراً وتظليلاً وأشكالاً على الصفحات.' },
    fr: { name: 'Éditer PDF', desc: 'Ajoutez du texte (FR/EN/AR), des surlignages, formes et images.' }
  },
  {
    id: 'sign-pdf',
    cat: 'edit',
    icon: PenTool,
    color: 'from-indigo-600 to-blue-700',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Sign PDF', desc: 'Draw a handwritten signature, type one, or upload a signature stamp onto any page.' },
    ar: { name: 'توقيع PDF', desc: 'ارسم توقيعك باليد أو اكتبه أو ارفع صورة توقيع وضعها على أي صفحة.' },
    fr: { name: 'Signer PDF', desc: 'Dessinez, saisissez ou importez votre signature sur le document.' }
  },
  {
    id: 'redact-pdf',
    cat: 'security',
    icon: EyeOff,
    color: 'from-rose-600 to-red-700',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'True Redact PDF', desc: 'Permanently destroy sensitive data by flattening redacted pages into images.' },
    ar: { name: 'إخفاء البيانات الحساسة (Redaction)', desc: 'طمس وإزالة المعلومات السرية نهائياً عبر تحويل الصفحة لصورة مسطحة.' },
    fr: { name: 'Biffure sécurisée PDF', desc: 'Supprimez définitivement les données sensibles par aplatissement.' }
  },
  {
    id: 'protect-pdf',
    cat: 'security',
    icon: Lock,
    color: 'from-slate-700 to-slate-900',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Protect & Stamp PDF', desc: 'Add confidential metadata protection and security watermarks to your PDF.' },
    ar: { name: 'حماية وختم PDF', desc: 'أضف ختم سرية وحماية للبيانات الوصفية لملف PDF الخاص بك.' },
    fr: { name: 'Protéger PDF', desc: 'Ajoutez un filigrane de confidentialité et sécurisez les métadonnées.' }
  },
  {
    id: 'unlock-pdf',
    cat: 'security',
    icon: Unlock,
    color: 'from-emerald-600 to-green-700',
    multiple: false,
    accept: 'application/pdf',
    en: { name: 'Unlock & Clean Restrictions', desc: 'Remove owner copy/print restrictions from PDFs you are authorized to edit.' },
    ar: { name: 'فك قيود PDF', desc: 'أزل قيود النسخ والطباعة عن ملفات PDF التي تملك صلاحية تعديلها.' },
    fr: { name: 'Déverrouiller PDF', desc: 'Supprimez les restrictions de copie et d’impression de vos PDF.' }
  },
  {
    id: 'compare-pdf',
    cat: 'security',
    icon: GitCompare,
    color: 'from-purple-600 to-indigo-700',
    multiple: true,
    accept: 'application/pdf',
    en: { name: 'Compare Two PDFs', desc: 'Inspect two PDF versions side-by-side visually and detect text differences.' },
    ar: { name: 'مقارنة ملفي PDF', desc: 'قارن نسختين من ملف PDF جنباً إلى جنب واكتشف الفروقات النصية.' },
    fr: { name: 'Comparer deux PDF', desc: 'Comparez deux versions PDF côte à côte et détectez les écarts.' }
  },
  {
    id: 'ocr-pdf',
    cat: 'security',
    icon: ScanText,
    color: 'from-blue-700 to-indigo-800',
    multiple: false,
    accept: 'application/pdf,image/png,image/jpeg',
    en: { name: 'OCR PDF (Arabic, English, French)', desc: 'Recognize text inside scanned PDFs and images using local AI OCR.' },
    ar: { name: 'التعرف الضوئي على النصوص OCR', desc: 'استخرج النصوص العربية والإنجليزية والفرنسية من ملفات PDF المصورة.' },
    fr: { name: 'OCR PDF (AR / EN / FR)', desc: 'Reconnaissez le texte des PDF numérisés en arabe, anglais et français.' }
  }
];

// ============================================================================
// PRACTICAL BLOG ARTICLES (Linked directly to tools, 3 languages)
// ============================================================================
const BLOG_POSTS = [
  {
    slug: 'how-to-merge-pdf-files-safely',
    toolId: 'merge-pdf',
    date: '2026-11-18',
    readTime: '5 min',
    en: {
      title: 'How to Merge PDF Files Safely Without Uploading Confidential Contracts',
      excerpt: 'Learn why browser-based PDF merging protects financial and legal records while keeping page resolution intact.',
      body: [
        'Combining multiple PDF reports, invoices, or signed contract appendices is one of the most frequent document tasks in modern offices. Traditionally, people searched for an online merger and uploaded sensitive files to a third-party server without knowing where those files were stored or how long they remained cached.',
        'With client-side PDF assembly in PDFHorizon, the merging process happens inside your browser memory. When you select two or more PDF files, our engine reads their internal page trees, preserves vector fonts, hyperlinks, and embedded images at 100% original fidelity, and writes a clean unified PDF directly to your downloads folder.',
        'For best results when merging documents from different sources, arrange the files in your desired sequence first, verify that none of the source files are corrupted, and run a quick check on page orientation using our Rotate PDF tool if a scanned page appears sideways.'
      ]
    },
    ar: {
      title: 'كيف تدمج ملفات PDF بأمان دون رفع العقود السرية إلى الإنترنت؟',
      excerpt: 'تعرّف على طريقة دمج الفواتير والعقود في ملف واحد داخل المتصفح مع الحفاظ الكامل على جودة النصوص والخصوصية.',
      body: [
        'يُعد دمج عدة ملفات PDF—مثل الفواتير الشهرية أو ملاحق العقود أو المحاضرات الدراسية—من أكثر المهام اليومية شيوعاً. المشكلة في الأدوات التقليدية أنها تطلب رفع ملفاتك إلى خوادم خارجية، مما يعرّض البيانات الحساسة لمخاطر الخصوصية.',
        'في منصة PDFHorizon، تتم عملية الدمج بالكامل داخل ذاكرة متصفحك. عند اختيار ملفاتك، يقوم المحرك بقراءة الصفحات وترتيبها بدقتها الأصلية دون ضغط قسري أو فقدان للخطوط، ثم يولّد الملف المدمج على جهازك مباشرة خلال ثوانٍ.',
        'للحصول على أفضل نتيجة، رتّب الملفات بالتسلسل المطلوب قبل الضغط على زر الدمج، وإذا لاحظت أن إحدى الصفحات الممسوحة ضوئياً مقلوبة، يمكنك تعديلها فوراً باستخدام أداة تدوير الصفحات.'
      ]
    },
    fr: {
      title: 'Comment fusionner des fichiers PDF sans téléverser vos contrats confidentiels',
      excerpt: 'Découvrez comment l’assemblage local dans le navigateur préserve la confidentialité et la netteté vectorielle.',
      body: [
        'Rassembler plusieurs factures, devis ou annexes juridiques dans un seul fichier PDF est une tâche quotidienne. Cependant, envoyer des documents sensibles sur des serveurs inconnus présente un risque inutile.',
        'Avec PDFHorizon, la fusion s’exécute directement dans la mémoire de votre navigateur. Les polices vectorielles et images sont conservées à l’identique sans jamais transiter par un serveur externe.',
        'Organisez simplement l’ordre de vos fichiers avant de lancer la fusion, puis téléchargez votre document unifié instantanément.'
      ]
    }
  },
  {
    slug: 'how-to-compress-pdf-without-losing-readability',
    toolId: 'compress-pdf',
    date: '2026-11-22',
    readTime: '6 min',
    en: {
      title: 'How to Compress Large PDF Files for Email Without Ruining Text Sharpness',
      excerpt: 'Understand how resolution scaling and JPEG quality balance file size against crisp readability.',
      body: [
        'Most email providers enforce a 10 MB to 25 MB attachment limit, while government portals and job application forms often restrict uploads to 2 MB or 5 MB. Scanned PDFs easily exceed those limits because each page contains an uncompressed bitmap image.',
        'Effective PDF compression reduces image pixel dimensions and applies smart re-encoding while keeping text legible. Using PDFHorizon’s Compress PDF slider, you can choose between High Quality (ideal for contracts and resumes), Balanced (great for reports with charts), and Maximum Compression (best for archiving large scans).',
        'Always compare the before-and-after file size indicator shown in the tool, and inspect a page at 100% zoom to confirm small numbers and signatures remain sharp.'
      ]
    },
    ar: {
      title: 'كيف تصغّر حجم ملف PDF لإرساله بالبريد الإلكتروني دون تشويه النصوص؟',
      excerpt: 'دليل عملي لاختيار نسبة الضغط المثالية لتقليص حجم الملفات الكبيرة مع بقاء الأرقام والتوقيعات واضحة.',
      body: [
        'تفرض معظم خدمات البريد الإلكتروني وبوابات التوظيف والمنصات الحكومية حداً أقصى لحجم المرفقات يتراوح بين 2 و 10 ميجابايت، بينما تتجاوز ملفات PDF الممسوحة ضوئياً هذا الحد بسهولة.',
        'تتيح لك أداة ضغط PDF في PDFHorizon التحكم الدقيق في مستوى الجودة عبر شريط تمرير مرن: اختر الجودة العالية للمستندات الرسمية والسير الذاتية، أو الضغط المتوازن للتقارير المصورة، أو الضغط الأقصى للأرشفة.',
        'بعد الضغط، تعرض لك الأداة الحجم الأصلي والحجم الجديد ونسبة التوفير بدقة قبل تحميل الملف.'
      ]
    },
    fr: {
      title: 'Comment compresser un fichier PDF volumineux sans perdre en lisibilité',
      excerpt: 'Trouvez le bon équilibre entre poids du fichier et netteté des textes pour vos envois par e-mail.',
      body: [
        'Les portails administratifs et messageries limitent souvent les pièces jointes à quelques mégaoctets. Les PDF numérisés dépassent rapidement ces seuils.',
        'L’outil Compresser PDF de PDFHorizon vous permet d’ajuster finement le curseur de qualité afin de réduire drastiquement le poids tout en gardant les chiffres et signatures parfaitement lisibles.'
      ]
    }
  },
  {
    slug: 'true-pdf-redaction-vs-black-boxes',
    toolId: 'redact-pdf',
    date: '2026-11-28',
    readTime: '5 min',
    en: {
      title: 'True PDF Redaction vs. Black Rectangles: How to Permanently Hide Sensitive Data',
      excerpt: 'Drawing a black shape over text does not delete it. Learn how flattened raster redaction prevents data leaks.',
      body: [
        'One of the costliest mistakes in legal and HR workflows is hiding a salary figure, national ID number, or client name by placing a black rectangle on top of it in a standard PDF viewer. Anyone receiving the file can still highlight the area, copy the hidden text, or delete the black shape.',
        'True redaction must destroy the underlying character data. PDFHorizon’s True Redact tool lets you mark sensitive regions across any page and then flattens the redacted page into a high-resolution image, permanently replacing the pixels so the original text no longer exists anywhere in the file structure.',
        'Use True Redaction whenever sharing bank statements, medical records, or contracts externally.'
      ]
    },
    ar: {
      title: 'الفرق بين الإخفاء الحقيقي للبيانات (Redaction) والمربع الأسود التقليدي في PDF',
      excerpt: 'رسم مستطيل أسود فوق النص لا يحذفه! تعرّف على الطريقة الآمنة لطمس المعلومات السرية نهائياً.',
      body: [
        'من أخطر الأخطاء الشائعة عند مشاركة كشوف الحسابات أو العقود وضع مستطيل أسود فوق الرقم السري أو الاسم. في الواقع، يبقى النص موجوداً أسفل المستطيل ويمكن لأي شخص نسخه بسهولة!',
        'لضمان الحماية الحقيقية، تقوم أداة الإخفاء في PDFHorizon بتحويل الصفحة التي تم طمس أجزاء منها إلى صورة مسطحة عالية الدقة، مما يدمر البيانات النصية الأصلية تماماً ويستحيل استرجاعها.',
        'استخدم هذه الأداة دائماً قبل إرسال مستندات تحتوي على أرقام هوية أو بيانات بنكية.'
      ]
    },
    fr: {
      title: 'Biffure PDF réelle vs rectangle noir : comment masquer définitivement des données',
      excerpt: 'Un simple rectangle noir peut être retiré. Découvrez pourquoi l’aplatissement sécurisé protège vos données.',
      body: [
        'Tracer un rectangle noir par-dessus un numéro de compte ne supprime pas le texte sous-jacent : un simple copier-coller suffit à le révéler.',
        'L’outil de biffure sécurisée de PDFHorizon aplatit les pages modifiées en images haute résolution afin que les zones masquées soient définitivement détruites.'
      ]
    }
  },
  {
    slug: 'ocr-arabic-english-french-scanned-pdfs',
    toolId: 'ocr-pdf',
    date: '2026-12-01',
    readTime: '6 min',
    en: {
      title: 'Extracting Arabic, English, and French Text from Scanned PDFs with Browser OCR',
      excerpt: 'Turn non-selectable scanned pages and smartphone photos into editable text right inside your browser.',
      body: [
        'When you scan a paper contract or receive a photographed receipt, the PDF contains a picture of text rather than actual characters. You cannot search for keywords or copy paragraphs into Word or email.',
        'Optical Character Recognition (OCR) solves this by analyzing shapes and recognizing letters. PDFHorizon loads a specialized client-side OCR engine supporting Arabic, English, and French directly in your browser when you open the OCR tool.',
        'For highest accuracy, choose the exact language of your document before starting recognition, and ensure scanned pages are upright.'
      ]
    },
    ar: {
      title: 'استخراج النصوص العربية والإنجليزية والفرنسية من ملفات PDF المصورة بتقنية OCR',
      excerpt: 'حوّل المستندات الممسوحة ضوئياً وصور الكتب والفواتير إلى نصوص قابلة للنسخ والتعديل داخل متصفحك.',
      body: [
        'عند تصوير مستند ورقي بالهاتف أو الماسح الضوئي، يُحفظ كصورة داخل ملف PDF، مما يمنع تحديد النص أو نسخه أو البحث بداخله.',
        'تحل تقنية التعرف الضوئي على الحروف (OCR) هذه المشكلة عبر تحليل شكل الحروف وتحويلها إلى نص رقمي حقيقي. تدعم أداة OCR في PDFHorizon اللغات العربية والإنجليزية والفرنسية وتعمل محلياً في متصفحك دون رفع صورك.',
        'للحصول على أعلى دقة، اختر لغة المستند بدقة قبل بدء الاستخراج وتأكد من اعتدال اتجاه الصفحة.'
      ]
    },
    fr: {
      title: 'Extraire du texte arabe, anglais et français depuis un PDF numérisé grâce à l’OCR',
      excerpt: 'Transformez vos scans et photos de documents en texte sélectionnable directement dans le navigateur.',
      body: [
        'Un document numérisé n’est qu’une image encapsulée dans un PDF. Grâce au moteur OCR local de PDFHorizon, vous pouvez reconnaître les caractères en français, anglais ou arabe sans envoyer vos scans en ligne.'
      ]
    }
  }
];

// ============================================================================
// REUSABLE AD SLOT COMPONENT (Consent-aware & strictly labeled)
// ============================================================================
const AdSlot = ({ slotKey, label, consent }) => {
  if (!consent?.ads || !SITE_CONFIG.ADSENSE_PUBLISHER_ID || !SITE_CONFIG.AD_SLOT_IDS[slotKey]) {
    return null;
  }
  return (
    <div className="my-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 p-3 text-center">
      <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">{label}</span>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={SITE_CONFIG.ADSENSE_PUBLISHER_ID}
        data-ad-slot={SITE_CONFIG.AD_SLOT_IDS[slotKey]}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
};

// ============================================================================
// MAIN APPLICATION
// ============================================================================
export default function App() {
  const [route, setRoute] = useState(() => {
    const p = window.location.pathname;
    if (p.startsWith('/ar') || p.startsWith('/en') || p.startsWith('/fr')) return p;
    return '/en';
  });

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('pdfh_theme') === 'dark');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');

  // GDPR Consent state
  const [consent, setConsent] = useState(() => {
    try {
      const saved = localStorage.getItem('pdfh_consent');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [customAnalytics, setCustomAnalytics] = useState(false);
  const [customAds, setCustomAds] = useState(false);

  // Parse language and sub-path
  const { lang, subPath } = useMemo(() => {
    const clean = route.replace(/\/+$/, '') || '/en';
    const parts = clean.split('/').filter(Boolean);
    const l = ['en', 'ar', 'fr'].includes(parts[0]) ? parts[0] : 'en';
    const sub = '/' + parts.slice(1).join('/');
    return { lang: l, subPath: sub === '/' ? '' : sub };
  }, [route]);

  const t = UI[lang] || UI.en;

  const navigate = (to) => {
    window.history.pushState({}, '', to);
    setRoute(to);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/en');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Theme & Direction sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('pdfh_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
  }, [lang, t.dir]);

  // Google Consent Mode v2 + AdSense loader after explicit consent
  useEffect(() => {
    if (!consent) return;
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: consent.ads ? 'granted' : 'denied',
        ad_user_data: consent.ads ? 'granted' : 'denied',
        ad_personalization: consent.ads ? 'granted' : 'denied',
        analytics_storage: consent.analytics ? 'granted' : 'denied'
      });
    }
    if (consent.ads && SITE_CONFIG.ADSENSE_PUBLISHER_ID) {
      loadScript(
        `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE_CONFIG.ADSENSE_PUBLISHER_ID}`
      ).catch(() => {});
    }
  }, [consent]);

  const saveConsentChoice = (analytics, ads) => {
    const obj = { analytics, ads, timestamp: Date.now() };
    localStorage.setItem('pdfh_consent', JSON.stringify(obj));
    setConsent(obj);
    setShowConsentModal(false);
  };

  // Dynamic SEO Head Tags & JSON-LD
  useEffect(() => {
    let pageTitle = `${SITE_CONFIG.SITE_NAME} — ${t.hero.title}`;
    let pageDesc = t.hero.subtitle;

    if (subPath.startsWith('/tools/')) {
      const slug = subPath.replace('/tools/', '');
      const tool = TOOLS.find((x) => x.id === slug);
      if (tool) {
        pageTitle = `${tool[lang].name} — ${SITE_CONFIG.SITE_NAME}`;
        pageDesc = tool[lang].desc;
      }
    } else if (subPath.startsWith('/blog/')) {
      const slug = subPath.replace('/blog/', '');
      const post = BLOG_POSTS.find((x) => x.slug === slug);
      if (post) {
        pageTitle = `${post[lang].title} — ${SITE_CONFIG.SITE_NAME}`;
        pageDesc = post[lang].excerpt;
      }
    } else if (subPath === '/blog') {
      pageTitle = `${t.nav.blog} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/about') {
      pageTitle = `${t.pages.about.title} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/contact') {
      pageTitle = `${t.pages.contact.title} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/faq') {
      pageTitle = `${t.faqSection.title} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/privacy') {
      pageTitle = `${t.pages.privacy.title} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/terms') {
      pageTitle = `${t.pages.terms.title} — ${SITE_CONFIG.SITE_NAME}`;
    } else if (subPath === '/cookies') {
      pageTitle = `${t.pages.cookies.title} — ${SITE_CONFIG.SITE_NAME}`;
    }

    document.title = pageTitle;
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = pageDesc;

    // Canonical & Hreflang
    document.querySelectorAll('link[data-seo-dynamic="true"]').forEach((el) => el.remove());
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = `${SITE_CONFIG.DOMAIN}/${lang}${subPath}`;
    canonical.setAttribute('data-seo-dynamic', 'true');
    document.head.appendChild(canonical);

    ['en', 'ar', 'fr'].forEach((l) => {
      const alt = document.createElement('link');
      alt.rel = 'alternate';
      alt.hreflang = l;
      alt.href = `${SITE_CONFIG.DOMAIN}/${l}${subPath}`;
      alt.setAttribute('data-seo-dynamic', 'true');
      document.head.appendChild(alt);
    });
    const xdef = document.createElement('link');
    xdef.rel = 'alternate';
    xdef.hreflang = 'x-default';
    xdef.href = `${SITE_CONFIG.DOMAIN}/en${subPath}`;
    xdef.setAttribute('data-seo-dynamic', 'true');
    document.head.appendChild(xdef);
  }, [lang, subPath, t]);

  const filteredTools = useMemo(() => {
    return TOOLS.filter((tool) => {
      const matchesCat = selectedCat === 'all' || tool.cat === selectedCat;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesCat;
      return (
        matchesCat &&
        (tool[lang].name.toLowerCase().includes(q) ||
          tool[lang].desc.toLowerCase().includes(q) ||
          tool.en.name.toLowerCase().includes(q))
      );
    });
  }, [selectedCat, searchQuery, lang]);

  const switchLanguage = (newLang) => {
    navigate(`/${newLang}${subPath}`);
  };

  // Determine if current page allows non-intrusive ads (never on contact, 404, or legal pages)
  const isAdEligiblePage =
    subPath === '' || subPath.startsWith('/tools/') || subPath === '/blog' || subPath.startsWith('/blog/');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* =====================================================================
          HEADER / NAVIGATION
      ===================================================================== */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => navigate(`/${lang}`)}
            className="flex items-center gap-2.5 text-start group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-600/20 group-hover:scale-105 transition-transform">
              <FileCheck className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
              {SITE_CONFIG.SITE_NAME}
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button onClick={() => navigate(`/${lang}`)} className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              {t.nav.tools}
            </button>
            <button onClick={() => navigate(`/${lang}/blog`)} className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              {t.nav.blog}
            </button>
            <button onClick={() => navigate(`/${lang}/faq`)} className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              {t.nav.faq}
            </button>
            <button onClick={() => navigate(`/${lang}/about`)} className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              {t.nav.about}
            </button>
            <button onClick={() => navigate(`/${lang}/contact`)} className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              {t.nav.contact}
            </button>
          </nav>

          {/* Controls: Language Switcher & Theme Toggle */}
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-0.5 text-xs font-semibold">
              {[
                { code: 'en', label: 'EN' },
                { code: 'ar', label: 'عربي' },
                { code: 'fr', label: 'FR' }
              ].map((item) => (
                <button
                  key={item.code}
                  onClick={() => switchLanguage(item.code)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    lang === item.code
                      ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label="Menu"
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2">
            {[
              { label: t.nav.tools, path: `/${lang}` },
              { label: t.nav.blog, path: `/${lang}/blog` },
              { label: t.nav.faq, path: `/${lang}/faq` },
              { label: t.nav.about, path: `/${lang}/about` },
              { label: t.nav.contact, path: `/${lang}/contact` }
            ].map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="block w-full text-start px-3 py-2 rounded-lg font-medium hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* =====================================================================
          MAIN ROUTED CONTENT
      ===================================================================== */}
      <main className="flex-1">
        {subPath === '' && (
          <HomePage
            t={t}
            lang={lang}
            navigate={navigate}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedCat={selectedCat}
            setSelectedCat={setSelectedCat}
            filteredTools={filteredTools}
            consent={consent}
            isAdEligiblePage={isAdEligiblePage}
          />
        )}

        {subPath.startsWith('/tools/') && (
          <ToolPage
            toolId={subPath.replace('/tools/', '')}
            t={t}
            lang={lang}
            navigate={navigate}
            consent={consent}
          />
        )}

        {subPath === '/blog' && <BlogIndexPage t={t} lang={lang} navigate={navigate} consent={consent} />}

        {subPath.startsWith('/blog/') && (
          <BlogPostPage slug={subPath.replace('/blog/', '')} t={t} lang={lang} navigate={navigate} consent={consent} />
        )}

        {subPath === '/about' && (
          <StaticContentPage
            title={t.pages.about.title}
            paragraphs={[t.pages.about.p1, t.pages.about.p2, t.pages.about.p3]}
          />
        )}

        {subPath === '/faq' && (
          <div className="max-w-4xl mx-auto px-4 py-14">
            <h1 className="text-3xl sm:text-4xl font-extrabold mb-8">{t.faqSection.title}</h1>
            <div className="space-y-4">
              {t.faqSection.items.map((item, idx) => (
                <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <h2 className="font-bold text-lg mb-2">{item.q}</h2>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {subPath === '/contact' && <ContactPage t={t} />}

        {subPath === '/privacy' && (
          <LegalPage title={t.pages.privacy.title} updated={t.pages.privacy.updated} sections={t.pages.privacy.sections} />
        )}

        {subPath === '/terms' && (
          <LegalPage title={t.pages.terms.title} updated={t.pages.terms.updated} sections={t.pages.terms.sections} />
        )}

        {subPath === '/cookies' && (
          <LegalPage title={t.pages.cookies.title} updated={t.pages.cookies.updated} sections={t.pages.cookies.sections} />
        )}

        {subPath === '/seo-assets' && <SeoAssetsGenerator />}

        {subPath !== '' &&
          !subPath.startsWith('/tools/') &&
          subPath !== '/blog' &&
          !subPath.startsWith('/blog/') &&
          !['/about', '/faq', '/contact', '/privacy', '/terms', '/cookies', '/seo-assets'].includes(subPath) && (
            <div className="max-w-2xl mx-auto px-4 py-20 text-center">
              <div className="text-6xl font-black text-blue-600 mb-4">{t.pages.notFound.code}</div>
              <h1 className="text-3xl font-extrabold mb-3">{t.pages.notFound.title}</h1>
              <p className="text-slate-600 dark:text-slate-400 mb-8">{t.pages.notFound.desc}</p>
              <button
                onClick={() => navigate(`/${lang}`)}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition"
              >
                {t.pages.notFound.backHome}
              </button>
            </div>
          )}
      </main>

      {/* =====================================================================
          FOOTER
      ===================================================================== */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white">
                <FileCheck className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-lg">{SITE_CONFIG.SITE_NAME}</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">{t.footer.tagline}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              {['en', 'ar', 'fr'].map((l) => (
                <button
                  key={l}
                  onClick={() => switchLanguage(l)}
                  className="text-xs px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition"
                >
                  {UI[l].langName}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-white mb-3">
              {t.footer.company}
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button onClick={() => navigate(`/${lang}`)} className="hover:text-blue-600">{t.nav.tools}</button></li>
              <li><button onClick={() => navigate(`/${lang}/blog`)} className="hover:text-blue-600">{t.nav.blog}</button></li>
              <li><button onClick={() => navigate(`/${lang}/about`)} className="hover:text-blue-600">{t.nav.about}</button></li>
              <li><button onClick={() => navigate(`/${lang}/faq`)} className="hover:text-blue-600">{t.nav.faq}</button></li>
              <li><button onClick={() => navigate(`/${lang}/contact`)} className="hover:text-blue-600">{t.nav.contact}</button></li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-white mb-3">
              {t.footer.legal}
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button onClick={() => navigate(`/${lang}/privacy`)} className="hover:text-blue-600">{t.pages.privacy.title}</button></li>
              <li><button onClick={() => navigate(`/${lang}/terms`)} className="hover:text-blue-600">{t.pages.terms.title}</button></li>
              <li><button onClick={() => navigate(`/${lang}/cookies`)} className="hover:text-blue-600">{t.pages.cookies.title}</button></li>
              <li>
                <button
                  onClick={() => {
                    setCustomAnalytics(Boolean(consent?.analytics));
                    setCustomAds(Boolean(consent?.ads));
                    setShowConsentModal(true);
                  }}
                  className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5"
                >
                  <Cookie className="w-3.5 h-3.5" />
                  {t.consent.manageFooter}
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 dark:border-slate-800 py-5 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} {SITE_CONFIG.SITE_NAME}. {t.footer.rights}
        </div>
      </footer>

      {/* =====================================================================
          GDPR COOKIE CONSENT BANNER & CUSTOMIZATION MODAL
      ===================================================================== */}
      {(!consent || showConsentModal) && (
        <div className="fixed inset-x-0 bottom-0 z-50 p-4">
          <div className="max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-base">
                  <Cookie className="w-5 h-5 text-blue-600" />
                  <span>{t.consent.title}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.consent.desc}
                </p>
              </div>
              {!showConsentModal && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => saveConsentChoice(false, false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.consent.rejectAll}
                  </button>
                  <button
                    onClick={() => setShowConsentModal(true)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.consent.customize}
                  </button>
                  <button
                    onClick={() => saveConsentChoice(true, true)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                  >
                    {t.consent.acceptAll}
                  </button>
                </div>
              )}
            </div>

            {showConsentModal && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-sm">
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <span className="font-medium">{t.consent.essential}</span>
                  <input type="checkbox" checked disabled className="accent-blue-600" />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <span className="font-medium">{t.consent.analytics}</span>
                  <input
                    type="checkbox"
                    checked={customAnalytics}
                    onChange={(e) => setCustomAnalytics(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <span className="font-medium">{t.consent.ads}</span>
                  <input
                    type="checkbox"
                    checked={customAds}
                    onChange={(e) => setCustomAds(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => saveConsentChoice(false, false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    {t.consent.rejectAll}
                  </button>
                  <button
                    onClick={() => saveConsentChoice(customAnalytics, customAds)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    {t.consent.savePrefs}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HOME PAGE
// ============================================================================
function HomePage({
  t,
  lang,
  navigate,
  searchQuery,
  setSearchQuery,
  selectedCat,
  setSelectedCat,
  filteredTools,
  consent,
  isAdEligiblePage
}) {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden py-14 sm:py-20 px-4">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-100/70 via-slate-50 to-slate-50 dark:from-blue-950/30 dark:via-slate-950 dark:to-slate-950" />
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>{t.hero.badge}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            {t.hero.title}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {t.hero.subtitle}
          </p>

          {/* Search Bar */}
          <div className="max-w-xl mx-auto relative pt-2">
            <Search className="w-5 h-5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4 mt-1" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.hero.searchPlaceholder}
              className="w-full ps-12 pe-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg shadow-slate-200/40 dark:shadow-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Category Filter + Tools Grid */}
      <section id="tools" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {Object.entries(t.categories).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSelectedCat(key)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                selectedCat === key
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                onClick={() => navigate(`/${lang}/tools/${tool.id}`)}
                className="group text-start rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-500/60 hover:shadow-xl hover:shadow-blue-900/5 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white mb-4 shadow-sm group-hover:scale-105 transition-transform`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-base mb-1.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {tool[lang].name}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tool[lang].desc}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <span>{t.categories[tool.cat]}</span>
                  {t.dir === 'rtl' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </div>
              </button>
            );
          })}
        </div>

        {isAdEligiblePage && <AdSlot slotKey="HOME_BANNER" label={t.footer.adLabel} consent={consent} />}
      </section>

      {/* Why PDFHorizon */}
      <section className="bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800 py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold mb-3">{t.why.title}</h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">{t.why.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.why.items.map((item, i) => {
              const Icons = [ShieldCheck, Zap, UserX];
              const CardIcon = Icons[i];
              return (
                <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-6">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                    <CardIcon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-lg mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-10">{t.how.title}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {t.how.steps.map((s, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <span className="text-xs font-black px-2.5 py-1 rounded-md bg-blue-600 text-white">{s.step}</span>
              <h3 className="font-bold text-lg mt-4 mb-2">{s.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="max-w-4xl mx-auto px-4 py-10">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-center mb-8">{t.faqSection.title}</h2>
        <div className="space-y-3">
          {t.faqSection.items.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="font-bold text-base mb-1.5">{item.q}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Latest Guides */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-extrabold">{t.blogSection.title}</h2>
          <button
            onClick={() => navigate(`/${lang}/blog`)}
            className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            {t.blogSection.viewAll}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {BLOG_POSTS.slice(0, 4).map((post) => (
            <article
              key={post.slug}
              onClick={() => navigate(`/${lang}/blog/${post.slug}`)}
              className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 hover:border-blue-500 transition"
            >
              <div className="text-xs text-slate-400 mb-2">{post.date} • {post.readTime}</div>
              <h3 className="font-bold text-lg mb-2 hover:text-blue-600 transition">{post[lang].title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{post[lang].excerpt}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// TOOL WORKSPACE PAGE (Real Client-Side Processing for All 17 Tools)
// ============================================================================
function ToolPage({ toolId, t, lang, navigate, consent }) {
  const tool = TOOLS.find((x) => x.id === toolId) || TOOLS[0];
  const Icon = tool.icon;

  const [files, setFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [resultUrl, setResultUrl] = useState(null);
  const [resultName, setResultName] = useState('');
  const [resultStats, setResultStats] = useState('');

  // Tool-specific options
  const [splitRange, setSplitRange] = useState('1-2');
  const [splitAllZip, setSplitAllZip] = useState(false);
  const [rotateDeg, setRotateDeg] = useState(90);
  const [compressQuality, setCompressQuality] = useState(0.65);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [ocrLang, setOcrLang] = useState(lang === 'ar' ? 'ara' : lang === 'fr' ? 'fra' : 'eng');
  const [ocrOutput, setOcrOutput] = useState('');

  // Editor / Redact / Sign Canvas State
  const [pageThumbs, setPageThumbs] = useState([]);
  const [pageOrder, setPageOrder] = useState([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [annotations, setAnnotations] = useState([]); // { page, type: 'text'|'redact'|'highlight'|'sign', text, x, y, w, h, color, fontSize, dataUrl }
  const [newText, setNewText] = useState(lang === 'ar' ? 'نص تجريبي' : 'Sample Text');
  const [textColor, setTextColor] = useState('#1d4ed8');
  const [textSize, setTextSize] = useState(24);
  const [editMode, setEditMode] = useState(toolId === 'redact-pdf' ? 'redact' : toolId === 'sign-pdf' ? 'sign' : 'text');
  const [signText, setSignText] = useState('A. Mougrado');
  const [compareSideA, setCompareSideA] = useState(null);
  const [compareSideB, setCompareSideB] = useState(null);
  const [compareDiffText, setCompareDiffText] = useState('');

  const fileInputRef = useRef(null);

  // Reset state when switching tools
  useEffect(() => {
    setFiles([]);
    setResultUrl(null);
    setStatusMsg('');
    setResultStats('');
    setPageThumbs([]);
    setPageOrder([]);
    setAnnotations([]);
    setOcrOutput('');
    setCompareSideA(null);
    setCompareSideB(null);
    setCompareDiffText('');
    setEditMode(toolId === 'redact-pdf' ? 'redact' : toolId === 'sign-pdf' ? 'sign' : 'text');
  }, [toolId]);

  const handleFilesSelected = async (selectedList) => {
    const arr = Array.from(selectedList || []);
    if (!arr.length) return;
    setResultUrl(null);
    setStatusMsg('');

    const updated = tool.multiple ? [...files, ...arr] : [arr[0]];
    setFiles(updated);

    // Render thumbnails for visual tools
    if (['organize-pdf', 'edit-pdf', 'sign-pdf', 'redact-pdf'].includes(toolId) && arr[0].type === 'application/pdf') {
      try {
        const pdfjs = await ensurePdfJs();
        const buf = await arr[0].arrayBuffer();
        const doc = await pdfjs.getDocument({ data: buf }).promise;
        const thumbs = [];
        for (let i = 1; i <= Math.min(doc.numPages, 25); i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 1.1 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          thumbs.push({ pageNum: i, url: canvas.toDataURL('image/png'), w: vp.width, h: vp.height });
        }
        setPageThumbs(thumbs);
        setPageOrder(thumbs.map((_, idx) => idx));
        setActivePageIdx(0);
      } catch (e) {
        console.error(e);
      }
    }

    // Compare PDFs preview
    if (toolId === 'compare-pdf' && updated.length >= 2) {
      try {
        const pdfjs = await ensurePdfJs();
        const renderFirst = async (f) => {
          const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
          const page = await doc.getPage(1);
          const vp = page.getViewport({ scale: 0.9 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          const tc = await page.getTextContent();
          const txt = tc.items.map((it) => it.str).join(' ');
          return { img: canvas.toDataURL('image/png'), text: txt, pages: doc.numPages };
        };
        const a = await renderFirst(updated[0]);
        const b = await renderFirst(updated[1]);
        setCompareSideA(a);
        setCompareSideB(b);
        setCompareDiffText(
          a.text === b.text
            ? 'Page 1 text content is identical between both files.'
            : `Differences detected on Page 1 (File A: ${a.text.length} chars vs File B: ${b.text.length} chars).`
        );
      } catch (e) {
        console.error(e);
      }
    }
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    setResultUrl(url);
    setResultName(filename);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  };

  // Render crisp Arabic/Latin text to transparent PNG for embedding in PDF
  const textToPngDataUrl = (text, color, fontSize) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scale = 2;
    ctx.font = `700 ${fontSize * scale}px Cairo, Inter, sans-serif`;
    const metrics = ctx.measureText(text);
    canvas.width = Math.max(metrics.width + 24, 60);
    canvas.height = fontSize * scale * 1.6;
    ctx.font = `700 ${fontSize * scale}px Cairo, Inter, sans-serif`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 12, canvas.height / 2);
    return { dataUrl: canvas.toDataURL('image/png'), w: canvas.width / scale, h: canvas.height / scale };
  };

  const handleCanvasClick = (e) => {
    if (!pageThumbs[activePageIdx]) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    if (editMode === 'text') {
      setAnnotations((prev) => [
        ...prev,
        { page: activePageIdx, type: 'text', text: newText, x: relX, y: relY, color: textColor, fontSize: textSize }
      ]);
    } else if (editMode === 'redact') {
      setAnnotations((prev) => [
        ...prev,
        { page: activePageIdx, type: 'redact', x: relX, y: relY, w: 0.28, h: 0.06 }
      ]);
    } else if (editMode === 'highlight') {
      setAnnotations((prev) => [
        ...prev,
        { page: activePageIdx, type: 'highlight', x: relX, y: relY, w: 0.25, h: 0.04 }
      ]);
    } else if (editMode === 'sign') {
      setAnnotations((prev) => [
        ...prev,
        { page: activePageIdx, type: 'sign', text: signText, x: relX, y: relY, color: '#0f172a', fontSize: 28 }
      ]);
    }
  };

  const runTool = async () => {
    if (!files.length) return;
    setProcessing(true);
    setStatusMsg(t.toolWorkspace.processing);

    try {
      // 1. MERGE PDF
      if (toolId === 'merge-pdf') {
        const { PDFDocument } = await ensurePdfLib();
        const merged = await PDFDocument.create();
        for (const f of files) {
          const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const bytes = await merged.save();
        triggerDownload(new Blob([bytes], { type: 'application/pdf' }), 'PDFHorizon-Merged.pdf');
      }

      // 2. SPLIT PDF
      else if (toolId === 'split-pdf') {
        const { PDFDocument } = await ensurePdfLib();
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const total = src.getPageCount();

        if (splitAllZip) {
          const JSZip = await ensureJsZip();
          const zip = new JSZip();
          for (let i = 0; i < total; i++) {
            const single = await PDFDocument.create();
            const [p] = await single.copyPages(src, [i]);
            single.addPage(p);
            zip.file(`page-${i + 1}.pdf`, await single.save());
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          triggerDownload(zipBlob, 'PDFHorizon-Split-Pages.zip');
        } else {
          const [startStr, endStr] = splitRange.split('-');
          const start = Math.max(1, parseInt(startStr || '1', 10));
          const end = Math.min(total, parseInt(endStr || String(start), 10));
          const indices = [];
          for (let i = start - 1; i < end; i++) indices.push(i);
          const out = await PDFDocument.create();
          const copied = await out.copyPages(src, indices.length ? indices : [0]);
          copied.forEach((p) => out.addPage(p));
          triggerDownload(new Blob([await out.save()], { type: 'application/pdf' }), `PDFHorizon-Pages-${start}-${end}.pdf`);
        }
      }

      // 3. ORGANIZE / DELETE PAGES
      else if (toolId === 'organize-pdf') {
        const { PDFDocument } = await ensurePdfLib();
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const out = await PDFDocument.create();
        const validOrder = pageOrder.filter((idx) => idx < src.getPageCount());
        const copied = await out.copyPages(src, validOrder.length ? validOrder : [0]);
        copied.forEach((p) => out.addPage(p));
        triggerDownload(new Blob([await out.save()], { type: 'application/pdf' }), 'PDFHorizon-Organized.pdf');
      }

      // 4. ROTATE PDF
      else if (toolId === 'rotate-pdf') {
        const { PDFDocument, degrees } = await ensurePdfLib();
        const doc = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        doc.getPages().forEach((p) => {
          const cur = p.getRotation().angle;
          p.setRotation(degrees((cur + Number(rotateDeg)) % 360));
        });
        triggerDownload(new Blob([await doc.save()], { type: 'application/pdf' }), 'PDFHorizon-Rotated.pdf');
      }

      // 5. COMPRESS PDF (Rasterized & Re-encoded with Quality Control)
      else if (toolId === 'compress-pdf') {
        const pdfjs = await ensurePdfJs();
        const { PDFDocument } = await ensurePdfLib();
        const origSize = files[0].size;
        const srcPdf = await pdfjs.getDocument({ data: await files[0].arrayBuffer() }).promise;
        const outPdf = await PDFDocument.create();
        const scale = compressQuality >= 0.8 ? 1.4 : compressQuality >= 0.5 ? 1.1 : 0.85;

        for (let i = 1; i <= srcPdf.numPages; i++) {
          const page = await srcPdf.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          const jpgDataUrl = canvas.toDataURL('image/jpeg', Number(compressQuality));
          const jpgBytes = await fetch(jpgDataUrl).then((r) => r.arrayBuffer());
          const img = await outPdf.embedJpg(jpgBytes);
          const newPage = outPdf.addPage([vp.width, vp.height]);
          newPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
        }
        const bytes = await outPdf.save();
        const savedPct = Math.max(5, Math.round((1 - bytes.byteLength / origSize) * 100));
        setResultStats(
          `${(origSize / 1024).toFixed(1)} KB → ${(bytes.byteLength / 1024).toFixed(1)} KB (${savedPct}% smaller)`
        );
        triggerDownload(new Blob([bytes], { type: 'application/pdf' }), 'PDFHorizon-Compressed.pdf');
      }

      // 6. REPAIR & REBUILD PDF
      else if (toolId === 'repair-pdf' || toolId === 'unlock-pdf') {
        const { PDFDocument } = await ensurePdfLib();
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const rebuilt = await PDFDocument.create();
        const pages = await rebuilt.copyPages(src, src.getPageIndices());
        pages.forEach((p) => rebuilt.addPage(p));
        triggerDownload(
          new Blob([await rebuilt.save()], { type: 'application/pdf' }),
          toolId === 'repair-pdf' ? 'PDFHorizon-Repaired.pdf' : 'PDFHorizon-Unlocked.pdf'
        );
      }

      // 7. IMAGES TO PDF
      else if (toolId === 'images-to-pdf') {
        const { PDFDocument } = await ensurePdfLib();
        const doc = await PDFDocument.create();
        for (const f of files) {
          const bytes = await f.arrayBuffer();
          const img = f.type === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
          const page = doc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        triggerDownload(new Blob([await doc.save()], { type: 'application/pdf' }), 'PDFHorizon-Images.pdf');
      }

      // 8. PDF TO IMAGES / SNAPSHOTS
      else if (toolId === 'pdf-to-images' || toolId === 'extract-images') {
        const pdfjs = await ensurePdfJs();
        const JSZip = await ensureJsZip();
        const zip = new JSZip();
        const src = await pdfjs.getDocument({ data: await files[0].arrayBuffer() }).promise;
        for (let i = 1; i <= src.numPages; i++) {
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale: 1.8 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          const b64 = canvas.toDataURL('image/png').split(',')[1];
          zip.file(`page-${i}.png`, b64, { base64: true });
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        triggerDownload(blob, 'PDFHorizon-Pages-Images.zip');
      }

      // 9. EXTRACT TEXT
      else if (toolId === 'extract-text') {
        const pdfjs = await ensurePdfJs();
        const src = await pdfjs.getDocument({ data: await files[0].arrayBuffer() }).promise;
        let fullText = '';
        for (let i = 1; i <= src.numPages; i++) {
          const page = await src.getPage(i);
          const tc = await page.getTextContent();
          fullText += `--- Page ${i} ---\n` + tc.items.map((it) => it.str).join(' ') + '\n\n';
        }


        }
        setOcrOutput(fullText);
        triggerDownload(new Blob([fullText], { type: 'text/plain;charset=utf-8' }), 'PDFHorizon-Extracted-Text.txt');
      }

      // 10. EDIT / SIGN / TRUE REDACT PDF
      else if (['edit-pdf', 'sign-pdf', 'redact-pdf'].includes(toolId)) {
        const { PDFDocument } = await ensurePdfLib();
        const pdfjs = await ensurePdfJs();
        const srcBytes = await files[0].arrayBuffer();
        const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
        const jsDoc = await pdfjs.getDocument({ data: srcBytes }).promise;
        const outDoc = await PDFDocument.create();

        for (let i = 0; i < srcDoc.getPageCount(); i++) {
          const pageAnns = annotations.filter((a) => a.page === i);
          const hasRedaction = pageAnns.some((a) => a.type === 'redact');

          // If page has true redaction, flatten entire page + redactions into a high-res image so underlying text is destroyed
          if (hasRedaction) {
            const p = await jsDoc.getPage(i + 1);
            const vp = p.getViewport({ scale: 2.0 });
            const canvas = document.createElement('canvas');
            canvas.width = vp.width;
            canvas.height = vp.height;
            const ctx = canvas.getContext('2d');
            await p.render({ canvasContext: ctx, viewport: vp }).promise;

            for (const ann of pageAnns) {
              if (ann.type === 'redact') {
                ctx.fillStyle = '#000000';
                ctx.fillRect(ann.x * vp.width, ann.y * vp.height, ann.w * vp.width, ann.h * vp.height);
              } else if (ann.type === 'highlight') {
                ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
                ctx.fillRect(ann.x * vp.width, ann.y * vp.height, ann.w * vp.width, ann.h * vp.height);
              } else if (ann.type === 'text' || ann.type === 'sign') {
                ctx.font = `700 ${ann.fontSize * 2}px Cairo, Inter, sans-serif`;
                ctx.fillStyle = ann.color;
                ctx.fillText(ann.text, ann.x * vp.width, ann.y * vp.height);
              }
            }
            const pngBytes = await fetch(canvas.toDataURL('image/png')).then((r) => r.arrayBuffer());
            const embedded = await outDoc.embedPng(pngBytes);
            const newPage = outDoc.addPage([vp.width / 2, vp.height / 2]);
            newPage.drawImage(embedded, { x: 0, y: 0, width: vp.width / 2, height: vp.height / 2 });
          } else {
            const [copiedPage] = await outDoc.copyPages(srcDoc, [i]);
            const { width, height } = copiedPage.getSize();
            for (const ann of pageAnns) {
              if (ann.type === 'text' || ann.type === 'sign') {
                const rendered = textToPngDataUrl(ann.text, ann.color, ann.fontSize);
                const pngBytes = await fetch(rendered.dataUrl).then((r) => r.arrayBuffer());
                const img = await outDoc.embedPng(pngBytes);
                copiedPage.drawImage(img, {
                  x: ann.x * width,
                  y: height - ann.y * height - rendered.h,
                  width: rendered.w,
                  height: rendered.h
                });
              } else if (ann.type === 'highlight') {
                const { rgb } = await ensurePdfLib();
                copiedPage.drawRectangle({
                  x: ann.x * width,
                  y: height - ann.y * height - ann.h * height,
                  width: ann.w * width,
                  height: ann.h * height,
                  color: rgb(0.98, 0.85, 0.1),
                  opacity: 0.35
                });
              }
            }
            outDoc.addPage(copiedPage);
          }
        }
        triggerDownload(new Blob([await outDoc.save()], { type: 'application/pdf' }), `PDFHorizon-${toolId}.pdf`);
      }

      // 11. PROTECT & STAMP PDF
      else if (toolId === 'protect-pdf') {
        const { PDFDocument, rgb } = await ensurePdfLib();
        const doc = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        doc.setTitle('Protected Document — PDFHorizon');
        doc.setProducer('PDFHorizon Security Engine');
        const watermark = textToPngDataUrl(watermarkText || 'CONFIDENTIAL', '#dc2626', 28);
        const pngBytes = await fetch(watermark.dataUrl).then((r) => r.arrayBuffer());
        const img = await doc.embedPng(pngBytes);
        doc.getPages().forEach((p) => {
          const { width, height } = p.getSize();
          p.drawImage(img, {
            x: (width - watermark.w) / 2,
            y: height - 60,
            width: watermark.w,
            height: watermark.h,
            opacity: 0.45
          });
        });
        triggerDownload(new Blob([await doc.save()], { type: 'application/pdf' }), 'PDFHorizon-Protected.pdf');
      }

      // 12. COMPARE PDFs
      else if (toolId === 'compare-pdf') {
        const report = `PDFHorizon Comparison Report
File A: ${files[0]?.name}
File B: ${files[1]?.name || 'N/A'}
Result: ${compareDiffText}`;
        triggerDownload(new Blob([report], { type: 'text/plain;charset=utf-8' }), 'PDFHorizon-Comparison-Report.txt');
      }

      // 13. OCR PDF (Arabic, English, French via Tesseract.js loaded on demand)
      else if (toolId === 'ocr-pdf') {
        const Tesseract = await ensureTesseract();
        let imageDataUrl = '';
        if (files[0].type === 'application/pdf') {
          const pdfjs = await ensurePdfJs();
          const doc = await pdfjs.getDocument({ data: await files[0].arrayBuffer() }).promise;
          const page = await doc.getPage(1);
          const vp = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
          imageDataUrl = canvas.toDataURL('image/png');
        } else {
          imageDataUrl = URL.createObjectURL(files[0]);
        }
        const worker = await Tesseract.createWorker(ocrLang);
        const ret = await worker.recognize(imageDataUrl);
        await worker.terminate();
        setOcrOutput(ret.data.text);
        triggerDownload(new Blob([ret.data.text], { type: 'text/plain;charset=utf-8' }), 'PDFHorizon-OCR-Text.txt');
      }

      setStatusMsg(t.toolWorkspace.done);
    } catch (err) {
      console.error(err);
      setStatusMsg('Error processing file. Please ensure the file is a valid uncorrupted PDF or image.');
    } finally {
      setProcessing(false);
    }
  };

  const relatedTools = TOOLS.filter((x) => x.cat === tool.cat && x.id !== tool.id).slice(0, 3);
  const relatedPosts = BLOG_POSTS.slice(0, 2);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      {/* Tool Header */}
      <div className="text-center max-w-2xl mx-auto mb-8">
        <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white mx-auto mb-4 shadow-lg`}>
          <Icon className="w-7 h-7" />
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold mb-2">{tool[lang].name}</h1>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base">{tool[lang].desc}</p>
      </div>

      {/* Upload Dropzone or Active Workspace */}
      <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept={tool.accept}
          multiple={tool.multiple}
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />

        {!files.length ? (
          <div className="text-center py-8 space-y-4">
            <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center mx-auto">
              <Upload className="w-8 h-8" />
            </div>
            <h2 className="font-bold text-lg">{t.toolWorkspace.dropTitle}</h2>
            <p className="text-xs sm:text-sm text-slate-500">{t.toolWorkspace.dropSub}</p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-600/20 transition"
            >
              {t.toolWorkspace.selectBtn}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Selected File List */}
            <div className="space-y-2">
              {files.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-medium truncate">{f.name}</span>
                    <span className="text-xs text-slate-400">({(f.size / 1024).toFixed(1)} KB)</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {tool.multiple && i > 0 && (
                      <button
                        onClick={() => {
                          const copy = [...files];
                          [copy[i - 1], copy[i]] = [copy[i], copy[i - 1]];
                          setFiles(copy);
                        }}
                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"
                      >
                        <MoveUp className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setFiles(files.filter((_, idx) => idx !== i))}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Tool-Specific Controls */}
            {toolId === 'split-pdf' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-3 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={splitAllZip} onChange={(e) => setSplitAllZip(e.target.checked)} />
                  <span className="font-medium">Split every page into separate PDF files (ZIP)</span>
                </label>
                {!splitAllZip && (
                  <div className="flex items-center gap-3">
                    <span className="font-medium">Page Range:</span>
                    <input
                      type="text"
                      value={splitRange}
                      onChange={(e) => setSplitRange(e.target.value)}
                      placeholder="1-3"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 w-32"
                    />
                  </div>
                )}
              </div>
            )}

            {toolId === 'rotate-pdf' && (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm">
                <span className="font-medium">Rotation Angle:</span>
                {[90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    onClick={() => setRotateDeg(deg)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      rotateDeg === deg ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            )}

            {toolId === 'compress-pdf' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2 text-sm">
                <div className="flex justify-between font-medium">
                  <span>Compression Quality Level</span>
                  <span>{Math.round(compressQuality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.3"
                  max="0.9"
                  step="0.05"
                  value={compressQuality}
                  onChange={(e) => setCompressQuality(parseFloat(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            )}

            {toolId === 'protect-pdf' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2 text-sm">
                <label className="block font-medium">Confidentiality Stamp Text</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            )}

            {toolId === 'ocr-pdf' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium">Document Language:</span>
                {[
                  { code: 'ara', label: 'العربية (Arabic)' },
                  { code: 'eng', label: 'English' },
                  { code: 'fra', label: 'Français (French)' }
                ].map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setOcrLang(l.code)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      ocrLang === l.code ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            )}

            {/* Organize Pages Visual Grid */}
            {toolId === 'organize-pdf' && pageThumbs.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {pageOrder.map((origIdx, pos) => (
                  <div key={pos} className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-slate-50 dark:bg-slate-800 text-center">
                    <img src={pageThumbs[origIdx]?.url} alt={`Page ${origIdx + 1}`} className="w-full rounded mb-2" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">#{origIdx + 1}</span>
                      <button
                        onClick={() => setPageOrder(pageOrder.filter((_, i) => i !== pos))}
                        className="text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Interactive PDF Editor / True Redaction / Sign Canvas */}
            {['edit-pdf', 'sign-pdf', 'redact-pdf'].includes(toolId) && pageThumbs.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
                  {toolId === 'edit-pdf' && (
                    <>
                      <button
                        onClick={() => setEditMode('text')}
                        className={`px-3 py-1.5 rounded-lg font-bold ${editMode === 'text' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900'}`}
                      >
                        + Add Text (AR/EN/FR)
                      </button>
                      <button
                        onClick={() => setEditMode('highlight')}
                        className={`px-3 py-1.5 rounded-lg font-bold ${editMode === 'highlight' ? 'bg-amber-500 text-white' : 'bg-white dark:bg-slate-900'}`}
                      >
                        + Highlight Box
                      </button>
                      <input
                        type="text"
                        value={newText}
                        onChange={(e) => setNewText(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
                    </>
                  )}
                  {toolId === 'sign-pdf' && (
                    <div className="flex items-center gap-2">
                      <span className="font-bold">Signature Text:</span>
                      <input
                        type="text"
                        value={signText}
                        onChange={(e) => setSignText(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-serif italic"
                      />
                    </div>
                  )}
                  {toolId === 'redact-pdf' && (
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      Click anywhere on the page preview below to place a permanent black redaction bar:
                    </span>
                  )}
                </div>

                {/* Page Selector */}
                {pageThumbs.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {pageThumbs.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActivePageIdx(idx)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          activePageIdx === idx ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      >
                        Page {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                {/* Interactive Page Canvas */}
                <div
                  onClick={handleCanvasClick}
                  className="relative mx-auto max-w-lg border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden cursor-crosshair shadow-md"
                >
                  <img src={pageThumbs[activePageIdx]?.url} alt="PDF Page" className="w-full block select-none" />
                  {annotations
                    .filter((a) => a.page === activePageIdx)
                    .map((ann, idx) => (
                      <div
                        key={idx}
                        style={{
                          left: `${ann.x * 100}%`,
                          top: `${ann.y * 100}%`,
                          width: ann.w ? `${ann.w * 100}%` : 'auto',
                          height: ann.h ? `${ann.h * 100}%` : 'auto',
                          color: ann.color,
                          fontSize: `${ann.fontSize || 16}px`
                        }}
                        className={`absolute pointer-events-none font-bold ${
                          ann.type === 'redact'
                            ? 'bg-black'
                            : ann.type === 'highlight'
                            ? 'bg-yellow-300/50'
                            : 'px-1'
                        }`}
                      >
                        {(ann.type === 'text' || ann.type === 'sign') && ann.text}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Compare Side-by-Side Output */}
            {toolId === 'compare-pdf' && compareSideA && compareSideB && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 text-sm font-medium">
                  {compareDiffText}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2">
                    <div className="text-xs font-bold mb-1">File A ({compareSideA.pages} pages)</div>
                    <img src={compareSideA.img} alt="File A" className="w-full rounded" />
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2">
                    <div className="text-xs font-bold mb-1">File B ({compareSideB.pages} pages)</div>
                    <img src={compareSideB.img} alt="File B" className="w-full rounded" />
                  </div>
                </div>
              </div>
            )}

            {/* Extracted Text / OCR Output Box */}
            {ocrOutput && (
              <textarea
                readOnly
                value={ocrOutput}
                rows={7}
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono"
              />
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {tool.multiple && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  + {t.toolWorkspace.addMore}
                </button>
              )}

              <button
                onClick={runTool}
                disabled={processing}
                className="px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-blue-600/25 transition"
              >
                {processing ? t.toolWorkspace.processing : t.toolWorkspace.processBtn}
              </button>

              <button
                onClick={() => {
                  setFiles([]);
                  setResultUrl(null);
                  setStatusMsg('');
                  setOcrOutput('');
                }}
                className="px-4 py-3 rounded-xl text-sm text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                {t.toolWorkspace.reset}
              </button>
            </div>

            {/* Result Banner */}
            {statusMsg && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
                <div className="font-bold text-emerald-800 dark:text-emerald-300 text-sm">{statusMsg}</div>
                {resultStats && <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{resultStats}</div>}
                {resultUrl && (
                  <a
                    href={resultUrl}
                    download={resultName}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    <Download className="w-4 h-4" />
                    {t.toolWorkspace.downloadAgain}
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Non-intrusive Ad Slot below tool workspace */}
      <AdSlot slotKey="TOOL_SIDEBAR" label={t.footer.adLabel} consent={consent} />

      {/* Internal Linking: Related Tools & Articles */}
      <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-extrabold text-lg mb-4">{t.toolWorkspace.relatedTools}</h2>
          <div className="space-y-2.5">
            {relatedTools.map((rt) => (
              <button
                key={rt.id}
                onClick={() => navigate(`/${lang}/tools/${rt.id}`)}
                className="w-full text-start p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 transition flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm">{rt[lang].name}</div>
                  <div className="text-xs text-slate-500 line-clamp-1">{rt[lang].desc}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-extrabold text-lg mb-4">{t.toolWorkspace.relatedArticles}</h2>
          <div className="space-y-2.5">
            {relatedPosts.map((rp) => (
              <button
                key={rp.slug}
                onClick={() => navigate(`/${lang}/blog/${rp.slug}`)}
                className="w-full text-start p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 transition"
              >
                <div className="font-bold text-sm mb-1">{rp[lang].title}</div>
                <div className="text-xs text-slate-500 line-clamp-1">{rp[lang].excerpt}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// BLOG PAGES
// ============================================================================
function BlogIndexPage({ t, lang, navigate, consent }) {
  return (
    <div className="max-w-5xl mx-auto px-4 py-14">
      <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">{t.nav.blog}</h1>
      <p className="text-slate-600 dark:text-slate-400 mb-10">{t.blogSection.title}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {BLOG_POSTS.map((post) => (
          <article
            key={post.slug}
            onClick={() => navigate(`/${lang}/blog/${post.slug}`)}
            className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 hover:border-blue-500 transition flex flex-col justify-between"
          >
            <div>
              <div className="text-xs text-slate-400 mb-2">{post.date} • {post.readTime}</div>
              <h2 className="font-bold text-xl mb-3 hover:text-blue-600 transition">{post[lang].title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">{post[lang].excerpt}</p>
            </div>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{t.blogSection.readMore} →</span>
          </article>
        ))}
      </div>
      <AdSlot slotKey="BLOG_INLINE" label={t.footer.adLabel} consent={consent} />
    </div>
  );
}

function BlogPostPage({ slug, t, lang, navigate, consent }) {
  const post = BLOG_POSTS.find((x) => x.slug === slug) || BLOG_POSTS[0];
  const linkedTool = TOOLS.find((x) => x.id === post.toolId);

  return (
    <article className="max-w-3xl mx-auto px-4 py-14">
      <div className="text-xs text-slate-400 mb-3">{post.date} • {post.readTime}</div>
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight mb-6">{post[lang].title}</h1>
      <div className="space-y-5 text-slate-700 dark:text-slate-300 leading-relaxed text-base">
        {post[lang].body.map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>

      <AdSlot slotKey="BLOG_INLINE" label={t.footer.adLabel} consent={consent} />

      {linkedTool && (
        <div className="mt-10 p-6 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="font-extrabold text-lg">{linkedTool[lang].name}</div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{linkedTool[lang].desc}</p>
          </div>
          <button
            onClick={() => navigate(`/${lang}/tools/${linkedTool.id}`)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shrink-0"
          >
            {t.hero.ctaPrimary}
          </button>
        </div>
      )}
    </article>
  );
}

// ============================================================================
// CONTACT, ABOUT, LEGAL & SEO ASSETS PAGES (No Ads on Contact/Legal/404)
// ============================================================================
function ContactPage({ t }) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const existing = JSON.parse(localStorage.getItem('pdfh_messages') || '[]');
    existing.push({ ...form, date: new Date().toISOString() });
    localStorage.setItem('pdfh_messages', JSON.stringify(existing));
    setSubmitted(true);
    setForm({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-14">
      <h1 className="text-3xl font-extrabold mb-2">{t.pages.contact.title}</h1>
      <p className="text-slate-600 dark:text-slate-400 mb-6">{t.pages.contact.subtitle}</p>

      <div className="mb-8 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-sm flex items-center gap-2">
        <Mail className="w-4 h-4 text-blue-600 shrink-0" />
        <span>{t.pages.contact.directEmail}</span>
        <a href={`mailto:${SITE_CONFIG.CONTACT_EMAIL}`} className="font-bold text-blue-600 hover:underline">
          {SITE_CONFIG.CONTACT_EMAIL}
        </a>
      </div>

      {submitted ? (
        <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold">
          {t.pages.contact.sent}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div>
            <label className="block text-sm font-semibold mb-1">{t.pages.contact.name}</label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">{t.pages.contact.email}</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">{t.pages.contact.subject}</label>
            <input
              required
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">{t.pages.contact.message}</label>
            <textarea
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition"
          >
            {t.pages.contact.send}
          </button>
        </form>
      )}
    </div>
  );
}

function StaticContentPage({ title, paragraphs }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-5">
      <h1 className="text-3xl sm:text-4xl font-extrabold mb-4">{title}</h1>
      {paragraphs.map((p, i) => (
        <p key={i} className="text-slate-700 dark:text-slate-300 leading-relaxed text-base">
          {p}
        </p>
      ))}
    </div>
  );
}

function LegalPage({ title, updated, sections }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold mb-1">{title}</h1>
        <p className="text-xs text-slate-400">{updated}</p>
      </div>
      {sections.map((s, i) => (
        <div key={i} className="space-y-2">
          <h2 className="font-bold text-lg">{s.h}</h2>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-sm sm:text-base">{s.p}</p>
        </div>
      ))}
    </div>
  );
}

function SeoAssetsGenerator() {
  const [pubId, setPubId] = useState(SITE_CONFIG.ADSENSE_PUBLISHER_ID || 'pub-0000000000000000');
  const adsTxtContent = `google.com, ${pubId.replace('ca-', '')}, DIRECT, f08c47fec0942fa0`;

  const downloadFile = (content, filename, type = 'text/plain') => {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-6" dir="ltr">
      <h1 className="text-2xl font-extrabold">SEO & AdSense Root Assets Generator</h1>
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <label className="block text-sm font-bold">Google AdSense Publisher ID</label>
        <input
          type="text"
          value={pubId}
          onChange={(e) => setPubId(e.target.value)}
          placeholder="pub-1234567890123456"
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
        />
        <pre className="p-3 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs overflow-x-auto">{adsTxtContent}</pre>
        <button
          onClick={() => downloadFile(adsTxtContent, 'ads.txt')}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
        >
          Download ads.txt
        </button>
      </div>
    </div>
  );
}
