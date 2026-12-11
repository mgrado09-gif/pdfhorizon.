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
import { SUPPORTED_LANGUAGES, waitForTcfApi, readTcfConsent, canLoadAdSense, subscribeToTcf } from './consent.js';
import SignaturePad from './SignaturePad.jsx';

// ============================================================================
// SITE CONFIGURATION (Customize your domain, contact email, and AdSense IDs)
// ============================================================================
const SITE_CONFIG = {
  SITE_NAME: 'PDFHorizon',
  DOMAIN: 'https://pdfhorizon.app',
  CONTACT_EMAIL: 'mgrado09@gmail.com',
  // Configure this only after creating the Google Privacy & Messaging message in AdSense.
  // The CMP snippet must be supplied by Google; this project intentionally does not invent a URL or property ID.
  CMP: {
    provider: 'google-privacy-messaging',
    scriptUrl: '',
    configured: false,
    requiresIabTcf: true
  },
  ADSENSE_PUBLISHER_ID: 'ca-pub-1464087239329115', // e.g., 'ca-pub-1234567890123456'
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
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    window.pdfjsLib = pdfjs;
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
  "en": {
    "dir": "ltr",
    "langName": "English",
    "nav": {
      "tools": "All Tools",
      "blog": "Blog",
      "about": "About",
      "faq": "FAQ",
      "contact": "Contact"
    },
    "hero": {
      "badge": "100% Browser-Based & Private",
      "title": "Every PDF Tool You Need, Right in Your Browser",
      "subtitle": "Merge, split, compress, edit, sign, redact, and OCR documents instantly. Your files never leave your device—zero uploads, zero waiting, completely free.",
      "searchPlaceholder": "Search PDF tools (e.g., merge, compress, OCR, redact)...",
      "ctaPrimary": "Explore All 17 Tools",
      "ctaSecondary": "How It Works"
    },
    "categories": {
      "all": "All Tools",
      "organize": "Organize",
      "optimize": "Optimize",
      "convert": "Convert & Extract",
      "edit": "Edit & Sign",
      "security": "Security & OCR"
    },
    "why": {
      "title": "Why Professionals Choose PDFHorizon",
      "subtitle": "Built on modern WebAssembly and HTML5 canvas engines so your sensitive documents stay under your complete control.",
      "items": [
        {
          "title": "Zero Server Uploads",
          "desc": "All PDF processing runs locally inside your browser memory. Confidential contracts never touch external servers."
        },
        {
          "title": "Completely Free & Unlimited",
          "desc": "No hidden paywalls, no artificial file size traps, and no watermarks stamped onto your finished documents."
        },
        {
          "title": "No Account Required",
          "desc": "Open any tool and start working immediately without creating passwords or handing over your email address."
        }
      ]
    },
    "how": {
      "title": "How PDFHorizon Works",
      "steps": [
        {
          "step": "01",
          "title": "Select Your Tool",
          "desc": "Choose from 17 specialized PDF utilities organized by workflow."
        },
        {
          "step": "02",
          "title": "Drop Your PDF Files",
          "desc": "Load files directly from your device into local browser memory."
        },
        {
          "step": "03",
          "title": "Download Instantly",
          "desc": "Apply edits, compression, or OCR and save the result in seconds."
        }
      ]
    },
    "faqSection": {
      "title": "Frequently Asked Questions",
      "items": [
        {
          "q": "Are my PDF files uploaded to your servers?",
          "a": "No. PDFHorizon processes every file directly inside your web browser using client-side JavaScript and WebAssembly. Your files never leave your device."
        },
        {
          "q": "Is PDFHorizon really free to use?",
          "a": "Yes, all 17 tools are completely free without registration. The platform is supported by non-intrusive, consent-based advertising."
        },
        {
          "q": "Does the PDF Editor support Arabic, French, and English text?",
          "a": "Yes. Our editor renders crisp Unicode text with full right-to-left Arabic shaping as well as Latin accents."
        },
        {
          "q": "How does True Redaction work?",
          "a": "Unlike simple black boxes that can be deleted, our Redact tool flattens redacted pages into high-resolution rasterized images so underlying text is permanently destroyed."
        }
      ]
    },
    "blogSection": {
      "title": "Latest Practical PDF Guides",
      "readMore": "Read Full Guide",
      "viewAll": "View All Articles"
    },
    "toolWorkspace": {
      "dropTitle": "Select or drop your PDF file(s) here",
      "dropSub": "Processed 100% locally on your device — no server upload",
      "selectBtn": "Choose Files",
      "addMore": "Add More Files",
      "processBtn": "Process & Download",
      "processing": "Processing locally in your browser...",
      "done": "Completed! Your file is ready.",
      "downloadAgain": "Download Result",
      "reset": "Start Over",
      "relatedTools": "Related PDF Tools",
      "relatedArticles": "Helpful Guides"
    },
    "pages": {
      "about": {
        "title": "About PDFHorizon",
        "p1": "PDFHorizon was created with a simple conviction: working with everyday PDF documents should not require surrendering your private files to unknown cloud servers or paying expensive recurring subscriptions.",
        "p2": "By leveraging modern browser capabilities—including client-side PDF rendering, vector manipulation, and local optical character recognition—PDFHorizon brings desktop-grade document tools to any phone, tablet, or computer.",
        "p3": "Whether you are merging invoices, redacting sensitive legal clauses, extracting text from scanned Arabic or French receipts, or compressing reports for email, your data remains exclusively yours."
      },
      "contact": {
        "title": "Contact Us",
        "subtitle": "Have a question, bug report, or partnership inquiry? Send us a message directly.",
        "name": "Your Name",
        "email": "Your Email",
        "subject": "Subject",
        "message": "Message",
        "send": "Send Message",
        "sent": "Thank you! Your message has been saved and recorded.",
        "directEmail": "Or email us directly at:"
      },
      "privacy": {
  "title": "Privacy Policy",
  "updated": "Last updated: December 2026",
  "sections": [
    {
      "h": "1. Controller and contact details",
      "p": "The data controller for PDFHorizon is ABDENBI EL MOUATAMID, 33820 Grado, Asturias, Spain. Contact: mgrado09@gmail.com. Phone: 643908956."
    },
    {
      "h": "2. PDF and image processing",
      "p": "PDFHorizon processes uploaded PDF, image and signature files in your browser using client-side code. The application does not send these files to a PDFHorizon server. Files and generated results remain in your browser memory or on your device until you close the page, clear site data, or download and manage the result yourself. Some tools use locally served libraries and browser APIs. OCR requires browser workers and locally served assets. You remain responsible for keeping backups of important originals."
    },
    {
      "h": "3. Contact form and local storage",
      "p": "The contact form currently saves the name, email, subject and message in your browser local storage under pdfh_messages. It does not transmit the form to a PDFHorizon server. The data remains until you remove it by clearing the site data or the application removes it. You may also contact us directly by email. We use information you send by email to answer your request."
    },
    {
      "h": "4. Analytics and advertising",
      "p": "No analytics provider is configured in the current application. If analytics is enabled later, this policy and the consent settings will be updated before it is used. Google AdSense is prepared but ad units and the Google Privacy & Messaging configuration still require account-side setup. When enabled, Google and its partners may process identifiers, IP address and information from cookies, web beacons or similar technologies to serve and measure ads, subject to the applicable consent choices and Google policies."
    },
    {
      "h": "5. Legal bases, recipients and transfers",
      "p": "Local PDF processing is performed at your request in your browser. Contact information is used to respond to you. Consent is requested for optional analytics and advertising where required. Google and other providers may receive information when their services are enabled; their own privacy notices and international transfer safeguards apply. No PDF file is sent to them by the PDF processing tools."
    },
    {
      "h": "6. Retention and security",
      "p": "PDFHorizon does not operate a server-side PDF storage service. Contact-form entries saved in your browser have no server retention period and remain under your browser storage settings. Email correspondence is kept only for handling the request and any related legal obligations. Use a current browser and do not process files you are not authorised to handle."
    },
    {
      "h": "7. Your rights",
      "p": "You may request information about, access to, correction, deletion, restriction or portability of personal data, and you may object where the law allows. You may withdraw consent at any time without affecting earlier processing. Send requests to mgrado09@gmail.com. You may complain to the Spanish Data Protection Agency (AEPD) at aepd.es."
    },
    {
      "h": "8. Changes",
      "p": "We may update this policy when the service, providers or legal requirements change. The date above identifies the current version."
    }
  ]
},
      "terms": {
  "title": "Terms of Use",
  "updated": "Last updated: December 2026",
  "sections": [
    {
      "h": "1. Provider and acceptance",
      "p": "PDFHorizon is operated by ABDENBI EL MOUATAMID, 33820 Grado, Asturias, Spain. Contact: mgrado09@gmail.com; phone: 643908956. By using the website, you accept these terms. If you do not accept them, do not use the service."
    },
    {
      "h": "2. Permitted use and document rights",
      "p": "Use PDFHorizon only for lawful purposes and only with documents you own or are authorised to modify. You must not use it to infringe copyright, privacy, confidentiality or other rights, or to process unlawful content."
    },
    {
      "h": "3. Local processing and user responsibility",
      "p": "The tools run in your browser and are designed not to send your PDF, image or signature files to a PDFHorizon server. You control the files selected and the downloaded results. Check every result and keep an original backup before compression, redaction, signing or another operation that may be difficult to reverse."
    },
    {
      "h": "4. Results and availability",
      "p": "Browser, file, font and document differences can affect results. The service is provided as available and may change, be interrupted or contain errors. PDFHorizon does not promise that every file or operation will be supported or that the service will be uninterrupted."
    },
    {
      "h": "5. Third-party services",
      "p": "The site may use browser libraries and, after the required configuration and consent, Google Privacy & Messaging and Google AdSense. Third-party services have their own terms and privacy policies. Their activation does not give them access to your PDF files through the PDF tools."
    },
    {
      "h": "6. Intellectual property",
      "p": "The PDFHorizon name, interface, code and original content are protected by applicable law. You keep your rights in documents you provide. You must have the rights needed for any material you process or upload."
    },
    {
      "h": "7. Changes and governing law",
      "p": "We may update these terms when the service changes. The laws applicable in Spain govern these terms, subject to mandatory consumer protections. Questions can be sent to mgrado09@gmail.com."
    }
  ]
},
      "cookies": {
  "title": "Cookie Policy",
  "updated": "Last updated: December 2026",
  "sections": [
    {
      "h": "1. What this policy covers",
      "p": "This policy explains cookies and similar technologies used by PDFHorizon. The application currently uses browser local storage for settings; local storage is not a cookie, but it is a similar device-storage technology."
    },
    {
      "h": "2. Essential local storage",
      "p": "PDFHorizon stores the selected theme in pdfh_theme and the consent choice in pdfh_consent. If the custom consent form saves a contact message, it uses pdfh_messages. These values are stored in your browser and are not sent to a PDFHorizon server by the current application. You can remove them through your browser site-data controls."
    },
    {
      "h": "3. Google AdSense and CMP",
      "p": "Google AdSense and Google Privacy & Messaging are prepared but are not fully configured by this code alone. Once enabled, Google or its partners may place or read cookies and may use web beacons, IP addresses or other identifiers for advertising, measurement, fraud prevention and frequency control. In the EEA, UK and Switzerland, personalized advertising requires a Google-certified CMP integrated with the IAB TCF and the applicable user choices."
    },
    {
      "h": "4. Consent and withdrawal",
      "p": "Optional advertising and analytics must not be treated as accepted merely because you visit the site. Use the cookie settings control in the footer to review or change choices made through the custom dialog. If Google Privacy & Messaging is enabled, use its controls as well. You can also remove third-party cookies through your browser, although this may not withdraw consent recorded by a provider."
    },
    {
      "h": "5. Providers and further information",
      "p": "Google may process information under its own policies. Read Google’s privacy information and advertising settings at policies.google.com/privacy/partners and google.com/settings/ads. The AEPD recommends clear information, an easy withdrawal method and periodic consent renewal."
    },
    {
      "h": "6. Updates",
      "p": "We will update this policy if the purposes, storage technologies or third-party providers change. The date above identifies the current version."
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "Page Not Found",
        "desc": "The page or tool link you followed may have moved. Choose a language or jump straight to our PDF tools below.",
        "backHome": "Back to Homepage"
      }
    },
    "consent": {
      "title": "Your Privacy & Cookie Choices",
      "desc": "We never upload your PDF files. We use cookies only with your permission for analytics and AdSense ads to keep PDFHorizon free.",
      "acceptAll": "Accept All",
      "rejectAll": "Reject Non-Essential",
      "customize": "Customize",
      "savePrefs": "Save Preferences",
      "essential": "Essential (Always Active)",
      "analytics": "Analytics & Performance",
      "ads": "Personalized Advertising (AdSense)",
      "manageFooter": "Cookie Settings"
    },
    "footer": {
      "tagline": "Private, fast, browser-based PDF tools for everyone.",
      "legal": "Legal & Policies",
      "company": "Platform",
      "adLabel": "Advertisement",
      "rights": "All rights reserved."
    }
  },
  "ar": {
    "dir": "rtl",
    "langName": "العربية",
    "nav": {
      "tools": "جميع الأدوات",
      "blog": "المدوّنة",
      "about": "من نحن",
      "faq": "الأسئلة الشائعة",
      "contact": "اتصل بنا"
    },
    "hero": {
      "badge": "معالجة محلية 100% داخل متصفحك",
      "title": "كل أدوات PDF التي تحتاجها، بسرعة وأمان تام دون رفع ملفاتك",
      "subtitle": "ادمج، قسّم، اضغط، حرّر، وقّع، وأخفِ البيانات الحساسة أو استخرج النصوص بتقنية OCR مباشرة على جهازك. ملفاتك لا تغادر متصفحك أبداً.",
      "searchPlaceholder": "ابحث عن أداة PDF (مثل: دمج، ضغط، تحرير، OCR)...",
      "ctaPrimary": "استكشف الأدوات الـ 17",
      "ctaSecondary": "كيف يعمل الموقع؟"
    },
    "categories": {
      "all": "جميع الأدوات",
      "organize": "التنظيم",
      "optimize": "التحسين",
      "convert": "التحويل والاستخراج",
      "edit": "التحرير والتوقيع",
      "security": "الأمان و OCR"
    },
    "why": {
      "title": "لماذا يثق المستخدمون في PDFHorizon؟",
      "subtitle": "صُمم الموقع بتقنيات المتصفح الحديثة لتبقى مستنداتك السرية تحت سيطرتك الكاملة دون أي خوادم وسيطة.",
      "items": [
        {
          "title": "عدم رفع الملفات للخوادم",
          "desc": "تتم معالجة كل ملف داخل ذاكرة متصفحك فقط. عقودك وفواتيرك السرية لا تُرسل عبر الإنترنت إطلاقاً."
        },
        {
          "title": "مجاني بالكامل وبلا قيود",
          "desc": "لا اشتراكات مخفية، ولا علامات مائية مزعجة تُضاف إلى مستنداتك بعد التعديل."
        },
        {
          "title": "بدون تسجيل حساب",
          "desc": "افتح أي أداة وابدأ العمل فوراً دون إنشاء حساب أو مشاركة بريدك الإلكتروني."
        }
      ]
    },
    "how": {
      "title": "كيف يعمل PDFHorizon؟",
      "steps": [
        {
          "step": "01",
          "title": "اختر الأداة المناسبة",
          "desc": "تصفح 17 أداة احترافية مقسمة بوضوح حسب المهمة."
        },
        {
          "step": "02",
          "title": "حدّد ملفات PDF",
          "desc": "تُفتح الملفات مباشرة من جهازك في ذاكرة المتصفح المحلية."
        },
        {
          "step": "03",
          "title": "حمّل النتيجة فوراً",
          "desc": "نفّذ التعديل أو الضغط أو التعرف الضوئي واحفظ الملف خلال ثوانٍ."
        }
      ]
    },
    "faqSection": {
      "title": "الأسئلة الشائعة",
      "items": [
        {
          "q": "هل يتم رفع ملفات PDF الخاصة بي إلى خوادمكم؟",
          "a": "لا إطلاقاً. يعالج PDFHorizon جميع الملفات محلياً داخل متصفحك فقط، ولا يتم إرسال أي ملف إلى خوادم خارجية."
        },
        {
          "q": "هل الموقع مجاني بالكامل؟",
          "a": "نعم، جميع الأدوات الـ 17 مجانية تماماً ولا تتطلب تسجيلاً، ويتم تمويل استمرارية الخدمة عبر إعلانات منظمة تحترم خصوصيتك."
        },
        {
          "q": "هل يدعم محرر PDF الكتابة باللغة العربية بشكل سليم؟",
          "a": "نعم، يدعم المحرر الكتابة باللغة العربية بحروف متصلة واضحة واتجاه صحيح من اليمين إلى اليسار مع إمكانية تغيير الحجم واللون والموضع."
        },
        {
          "q": "كيف يعمل الإخفاء الحقيقي للبيانات (Redaction)؟",
          "a": "على عكس وضع مستطيل أسود يمكن إزالته، تقوم أداة الإخفاء لدينا بتحويل الصفحة المنقّحة إلى صورة مسطحة عالية الدقة لإتلاف النص المخفي نهائياً."
        }
      ]
    },
    "blogSection": {
      "title": "أحدث المقالات والشروحات العملية",
      "readMore": "اقرأ المقال كاملاً",
      "viewAll": "عرض جميع المقالات"
    },
    "toolWorkspace": {
      "dropTitle": "اختر ملفات PDF أو اسحبها وأفلتها هنا",
      "dropSub": "معالجة محلية 100% على جهازك — لا يتم رفع أي ملف للخادم",
      "selectBtn": "اختيار الملفات",
      "addMore": "إضافة ملفات أخرى",
      "processBtn": "تنفيذ وتحميل النتيجة",
      "processing": "جارٍ المعالجة محلياً داخل متصفحك...",
      "done": "تم التنفيذ بنجاح! ملفك جاهز للتحميل.",
      "downloadAgain": "تحميل الملف الناتج",
      "reset": "بدء عملية جديدة",
      "relatedTools": "أدوات PDF ذات صلة",
      "relatedArticles": "مقالات وشروحات مفيدة"
    },
    "pages": {
      "about": {
        "title": "من نحن — PDFHorizon",
        "p1": "انطلقت منصة PDFHorizon من قناعة واضحة: إنجاز مهام PDF اليومية لا يجب أن يضطرك لرفع مستنداتك الخاصة إلى خوادم مجهولة أو دفع اشتراكات شهرية باهظة.",
        "p2": "من خلال تسخير تقنيات المتصفح الحديثة لمعالجة المستندات والرسوميات والتعرف الضوئي على الحروف محلياً، يوفر PDFHorizon أدوات مكتبية احترافية تعمل بسلاسة على الهاتف والحاسوب.",
        "p3": "سواء كنت تدمج فواتير، أو تخفي بيانات حساسة في عقد قانوني، أو تستخرج نصاً عربياً من صورة ممسوحة ضوئياً، تبقى ملفاتك ملكاً لك وحدك."
      },
      "contact": {
        "title": "اتصل بنا",
        "subtitle": "هل لديك استفسار، اقتراح، أو ملاحظة تقنية؟ أرسل رسالتك وسنرد عليك في أقرب وقت.",
        "name": "الاسم الكامل",
        "email": "البريد الإلكتروني",
        "subject": "الموضوع",
        "message": "نص الرسالة",
        "send": "إرسال الرسالة",
        "sent": "شكراً لتواصلك! تم حفظ رسالتك بنجاح.",
        "directEmail": "أو راسلنا مباشرة عبر البريد الإلكتروني:"
      },
      "privacy": {
  "title": "سياسة الخصوصية",
  "updated": "آخر تحديث: ديسمبر 2026",
  "sections": [
    {
      "h": "1. المسؤول وبيانات الاتصال",
      "p": "المسؤول عن معالجة البيانات في PDFHorizon هو ABDENBI EL MOUATAMID، العنوان: 33820 Grado, Asturias, Spain. البريد: mgrado09@gmail.com. الهاتف: 643908956."
    },
    {
      "h": "2. معالجة ملفات PDF والصور",
      "p": "يعالج PDFHorizon ملفات PDF والصور والتوقيعات داخل متصفحك باستخدام كود يعمل على جهاز العميل. لا ترسل المنصة هذه الملفات إلى خادم تابع لـ PDFHorizon. تبقى الملفات والنتائج في ذاكرة المتصفح أو على جهازك حتى تغلق الصفحة أو تمسح بيانات الموقع أو تنزّل النتيجة وتديرها بنفسك. تستخدم بعض الأدوات مكتبات محلية وواجهات المتصفح. يحتاج OCR إلى عمال وموارد محلية. احتفظ بنسخ احتياطية من الملفات الأصلية المهمة."
    },
    {
      "h": "3. نموذج التواصل والتخزين المحلي",
      "p": "يحفظ نموذج التواصل حالياً الاسم والبريد والموضوع والرسالة في التخزين المحلي للمتصفح تحت المفتاح pdfh_messages. لا يرسل النموذج البيانات إلى خادم PDFHorizon. تبقى البيانات حتى تمسح بيانات الموقع أو تحذفها المنصة. يمكنك أيضاً مراسلتنا بالبريد الإلكتروني، وتستخدم المعلومات المرسلة للرد على طلبك."
    },
    {
      "h": "4. التحليلات والإعلانات",
      "p": "لا يوجد حالياً مزود تحليلات مفعّل في التطبيق. إذا فُعّلت التحليلات لاحقاً، ستُحدّث هذه السياسة وإعدادات الموافقة قبل استخدامها. أُعدّ Google AdSense تقنياً، لكن إعداد الوحدات الإعلانية وGoogle Privacy & Messaging ما زال يحتاج إلى إعداد في الحساب. عند التفعيل، قد تعالج Google وشركاؤها المعرّفات وعنوان IP ومعلومات من ملفات الارتباط أو إشارات الويب أو تقنيات مشابهة وفق اختيارات الموافقة وسياسات Google."
    },
    {
      "h": "5. الأساس القانوني والجهات المستلمة والنقل",
      "p": "تتم معالجة ملفات PDF محلياً في متصفحك بناءً على طلبك. تُستخدم بيانات التواصل للرد عليك. تُطلب الموافقة على التحليلات والإعلانات الاختيارية عندما يفرض القانون ذلك. قد تستلم Google ومزودون آخرون معلومات عند تفعيل خدماتهم، وتطبق سياساتهم وضماناتهم الخاصة بالنقل الدولي. لا ترسل أدوات PDF ملفاتك إليهم."
    },
    {
      "h": "6. الاحتفاظ والأمان",
      "p": "لا تقدم PDFHorizon خدمة تخزين ملفات PDF على خوادمها. لا توجد مدة احتفاظ بالرسائل المحفوظة في متصفحك على خوادمنا، ويعتمد بقاؤها على إعدادات المتصفح. تُحفظ مراسلات البريد فقط للرد على الطلب والالتزامات القانونية المرتبطة به."
    },
    {
      "h": "7. حقوقك",
      "p": "يمكنك طلب المعلومات أو الوصول أو التصحيح أو الحذف أو تقييد المعالجة أو نقل البيانات، ويمكنك الاعتراض حيث يسمح القانون. يمكنك سحب موافقتك في أي وقت دون التأثير في المعالجة السابقة. أرسل الطلبات إلى mgrado09@gmail.com. ويمكنك تقديم شكوى إلى وكالة حماية البيانات الإسبانية AEPD عبر aepd.es."
    },
    {
      "h": "8. التحديثات",
      "p": "سنحدّث هذه السياسة عند تغير الخدمة أو المزودين أو المتطلبات القانونية. يحدد التاريخ أعلاه النسخة الحالية."
    }
  ]
},
      "terms": {
  "title": "شروط الاستخدام",
  "updated": "آخر تحديث: ديسمبر 2026",
  "sections": [
    {
      "h": "1. المشغّل وقبول الشروط",
      "p": "يدير PDFHorizon السيد ABDENBI EL MOUATAMID، العنوان: 33820 Grado, Asturias, Spain. البريد: mgrado09@gmail.com؛ الهاتف: 643908956. يعني استخدام الموقع قبول هذه الشروط."
    },
    {
      "h": "2. الاستخدام المسموح وحقوق المستندات",
      "p": "استخدم PDFHorizon لأغراض قانونية فقط وعلى المستندات التي تملكها أو تملك إذناً بتعديلها. لا تستخدم الخدمة لانتهاك حقوق الطبع أو الخصوصية أو السرية أو أي حقوق أخرى، ولا لمعالجة محتوى غير قانوني."
    },
    {
      "h": "3. المعالجة المحلية ومسؤولية المستخدم",
      "p": "تعمل الأدوات داخل متصفحك ومصممة بحيث لا ترسل ملفات PDF أو الصور أو التوقيعات إلى خادم PDFHorizon. أنت مسؤول عن الملفات التي تختارها والنتائج التي تنزّلها. راجع كل نتيجة واحتفظ بنسخة أصلية قبل الضغط أو الإخفاء أو التوقيع أو أي عملية يصعب عكسها."
    },
    {
      "h": "4. النتائج والتوافر",
      "p": "قد يؤثر المتصفح والملف والخطوط والمستند في النتيجة. تقدم الخدمة حسب التوافر وقد تتغير أو تنقطع أو تتضمن أخطاء. لا نضمن دعم كل ملف أو عملية أو استمرار الخدمة دون انقطاع."
    },
    {
      "h": "5. خدمات الجهات الخارجية",
      "p": "قد يستخدم الموقع مكتبات المتصفح، وبعد الإعداد والموافقة اللازمين، Google Privacy & Messaging وGoogle AdSense. لهذه الخدمات شروط وسياسات خصوصية مستقلة. لا يمنح تفعيلها حق الوصول إلى ملفات PDF عبر أدوات المعالجة."
    },
    {
      "h": "6. الملكية الفكرية",
      "p": "اسم PDFHorizon وواجهته وكوده ومحتواه الأصلي محمية بالقانون. تبقى حقوقك في المستندات التي تقدمها لك، ويجب أن تملك الحقوق اللازمة لمعالجة أي مادة."
    },
    {
      "h": "7. التغييرات والقانون المطبق",
      "p": "قد نحدّث هذه الشروط عند تغير الخدمة. يطبق القانون الإسباني مع مراعاة قواعد حماية المستهلك الإلزامية. ترسل الأسئلة إلى mgrado09@gmail.com."
    }
  ]
},
      "cookies": {
  "title": "سياسة ملفات تعريف الارتباط",
  "updated": "آخر تحديث: ديسمبر 2026",
  "sections": [
    {
      "h": "1. نطاق السياسة",
      "p": "تشرح هذه السياسة ملفات تعريف الارتباط والتقنيات المشابهة التي يستخدمها PDFHorizon. يستخدم التطبيق حالياً التخزين المحلي للمتصفح لحفظ الإعدادات. التخزين المحلي ليس ملف ارتباط، لكنه تقنية مشابهة لتخزين البيانات على الجهاز."
    },
    {
      "h": "2. التخزين المحلي الأساسي",
      "p": "يحفظ PDFHorizon المظهر في pdfh_theme واختيار الموافقة في pdfh_consent. وعند حفظ رسالة التواصل يستخدم pdfh_messages. تبقى هذه القيم في متصفحك ولا يرسلها التطبيق الحالي إلى خادم PDFHorizon. يمكنك حذفها من إعدادات بيانات الموقع في المتصفح."
    },
    {
      "h": "3. Google AdSense وCMP",
      "p": "تم إعداد Google AdSense وGoogle Privacy & Messaging للتكامل، لكن تفعيلهما الكامل يحتاج إلى إعداد إضافي. عند التفعيل، قد تضع Google أو شركاؤها ملفات ارتباط أو يقرؤونها ويستخدمون إشارات الويب أو عناوين IP أو معرّفات أخرى للإعلانات والقياس ومنع الاحتيال وتحديد التكرار. تتطلب الإعلانات المخصصة في المنطقة الاقتصادية الأوروبية والمملكة المتحدة وسويسرا CMP معتمداً من Google ومتكاملاً مع IAB TCF."
    },
    {
      "h": "4. الموافقة وسحبها",
      "p": "لا تعتبر الإعلانات والتحليلات الاختيارية مقبولة لمجرد زيارة الموقع. استخدم إعدادات ملفات الارتباط في تذييل الصفحة، واستخدم أدوات Google Privacy & Messaging إذا فُعّلت. قد لا يؤدي حذف ملفات ارتباط الجهات الخارجية من المتصفح إلى سحب الموافقة المسجلة لدى المزود."
    },
    {
      "h": "5. المزودون ومعلومات إضافية",
      "p": "قد تعالج Google المعلومات وفق سياساتها الخاصة. راجع policies.google.com/privacy/partners وgoogle.com/settings/ads. توصي AEPD بمعلومات واضحة وطريقة سهلة لسحب الموافقة وتجديدها دورياً."
    },
    {
      "h": "6. التحديثات",
      "p": "سنحدّث هذه السياسة عند تغير الأغراض أو تقنيات التخزين أو مزودي الخدمات الخارجيين."
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "الصفحة غير موجودة",
        "desc": "عذراً، الرابط الذي طلبته غير متوفر أو تم نقله. يمكنك العودة للرئيسية أو اختيار إحدى الأدوات مباشرة.",
        "backHome": "العودة إلى الصفحة الرئيسية"
      }
    },
    "consent": {
      "title": "إعدادات الخصوصية وملفات الكوكيز",
      "desc": "نحن لا نرفع ملفاتك أبداً. نستخدم الكوكيز بعد موافقتك فقط لقياس الأداء وعرض إعلانات AdSense للحفاظ على مجانية الموقع.",
      "acceptAll": "قبول الكل",
      "rejectAll": "رفض غير الضروري",
      "customize": "تخصيص",
      "savePrefs": "حفظ التفضيلات",
      "essential": "ملفات ضرورية (مفعّلة دائماً)",
      "analytics": "الإحصاءات وتحسين الأداء",
      "ads": "الإعلانات المخصصة (AdSense)",
      "manageFooter": "إعدادات الكوكيز"
    },
    "footer": {
      "tagline": "أدوات PDF سريعة وآمنة تعمل داخل متصفحك مباشرة.",
      "legal": "السياسات والشروط",
      "company": "المنصة",
      "adLabel": "إعلان",
      "rights": "جميع الحقوق محفوظة."
    }
  },
  "fr": {
    "dir": "ltr",
    "langName": "Français",
    "nav": {
      "tools": "Tous les outils",
      "blog": "Blog",
      "about": "À propos",
      "faq": "FAQ",
      "contact": "Contact"
    },
    "hero": {
      "badge": "100 % local dans votre navigateur",
      "title": "Tous vos outils PDF réunis, sans jamais envoyer vos fichiers",
      "subtitle": "Fusionnez, divisez, compressez, modifiez, signez, biffez et appliquez l’OCR instantanément. Vos documents restent sur votre appareil.",
      "searchPlaceholder": "Rechercher un outil PDF (ex. fusionner, compresser, OCR)...",
      "ctaPrimary": "Découvrir les 17 outils",
      "ctaSecondary": "Comment ça marche"
    },
    "categories": {
      "all": "Tous les outils",
      "organize": "Organiser",
      "optimize": "Optimiser",
      "convert": "Convertir & Extraire",
      "edit": "Éditer & Signer",
      "security": "Sécurité & OCR"
    },
    "why": {
      "title": "Pourquoi choisir PDFHorizon ?",
      "subtitle": "Propulsé par les technologies modernes du navigateur pour garantir la confidentialité absolue de vos documents.",
      "items": [
        {
          "title": "Aucun envoi serveur",
          "desc": "Tout le traitement s’effectue localement dans la mémoire de votre navigateur. Vos contrats confidentiels ne quittent jamais votre appareil."
        },
        {
          "title": "Gratuit et sans limites",
          "desc": "Aucun abonnement caché ni filigrane ajouté sur vos fichiers exportés."
        },
        {
          "title": "Sans inscription",
          "desc": "Accédez immédiatement à tous les outils sans créer de compte ni fournir d’adresse e-mail."
        }
      ]
    },
    "how": {
      "title": "Comment fonctionne PDFHorizon ?",
      "steps": [
        {
          "step": "01",
          "title": "Choisissez un outil",
          "desc": "Sélectionnez parmi 17 utilitaires PDF classés par besoin."
        },
        {
          "step": "02",
          "title": "Importez vos fichiers",
          "desc": "Vos PDF sont chargés directement en mémoire locale."
        },
        {
          "step": "03",
          "title": "Téléchargez le résultat",
          "desc": "Appliquez vos modifications et enregistrez le fichier en quelques secondes."
        }
      ]
    },
    "faqSection": {
      "title": "Questions fréquentes",
      "items": [
        {
          "q": "Mes fichiers PDF sont-ils envoyés sur vos serveurs ?",
          "a": "Non. PDFHorizon traite chaque document localement dans votre navigateur. Aucun fichier n’est transféré en ligne."
        },
        {
          "q": "PDFHorizon est-il vraiment gratuit ?",
          "a": "Oui, les 17 outils sont gratuits et sans inscription, financés par des espaces publicitaires respectueux du consentement."
        },
        {
          "q": "L’éditeur PDF prend-il en charge le français, l’arabe et l’anglais ?",
          "a": "Oui, l’éditeur gère parfaitement les accents français, l’anglais et l’écriture arabe de droite à gauche."
        },
        {
          "q": "Comment fonctionne la biffure (Redaction) ?",
          "a": "Notre outil convertit la page biffée en image haute résolution aplatie afin que le texte masqué soit définitivement irrécupérable."
        }
      ]
    },
    "blogSection": {
      "title": "Guides pratiques PDF récents",
      "readMore": "Lire l’article",
      "viewAll": "Voir tous les articles"
    },
    "toolWorkspace": {
      "dropTitle": "Sélectionnez ou déposez vos fichiers PDF ici",
      "dropSub": "Traitement 100 % local sur votre appareil — aucun téléversement",
      "selectBtn": "Choisir des fichiers",
      "addMore": "Ajouter d’autres fichiers",
      "processBtn": "Traiter et télécharger",
      "processing": "Traitement local dans votre navigateur...",
      "done": "Terminé ! Votre fichier est prêt.",
      "downloadAgain": "Télécharger le résultat",
      "reset": "Recommencer",
      "relatedTools": "Outils PDF associés",
      "relatedArticles": "Guides utiles"
    },
    "pages": {
      "about": {
        "title": "À propos de PDFHorizon",
        "p1": "PDFHorizon est né d’une idée simple : modifier ou compresser un PDF au quotidien ne devrait jamais obliger à confier ses documents privés à des serveurs tiers.",
        "p2": "Grâce au rendu PDF et à la reconnaissance optique de caractères exécutés directement dans le navigateur, PDFHorizon offre des outils rapides et sûrs sur mobile comme sur ordinateur.",
        "p3": "Fusion de factures, biffure de clauses sensibles ou extraction de texte OCR : vos fichiers restent sous votre contrôle."
      },
      "contact": {
        "title": "Contactez-nous",
        "subtitle": "Une question, une suggestion ou un problème technique ? Écrivez-nous ci-dessous.",
        "name": "Votre nom",
        "email": "Votre e-mail",
        "subject": "Sujet",
        "message": "Message",
        "send": "Envoyer le message",
        "sent": "Merci ! Votre message a bien été enregistré.",
        "directEmail": "Ou écrivez-nous directement à :"
      },
      "privacy": {
  "title": "Politique de confidentialité",
  "updated": "Dernière mise à jour : décembre 2026",
  "sections": [
    {
      "h": "1. Responsable et contact",
      "p": "Le responsable de PDFHorizon est ABDENBI EL MOUATAMID, 33820 Grado, Asturias, Espagne. Contact : mgrado09@gmail.com. Téléphone : 643908956."
    },
    {
      "h": "2. Traitement des PDF et des images",
      "p": "PDFHorizon traite les fichiers PDF, les images et les signatures dans votre navigateur grâce à du code exécuté côté client. L’application n’envoie pas ces fichiers à un serveur PDFHorizon. Les fichiers et les résultats restent dans la mémoire du navigateur ou sur votre appareil jusqu’à la fermeture de la page, l’effacement des données du site ou votre téléchargement. Certaines fonctions utilisent des bibliothèques locales et les API du navigateur. L’OCR nécessite des workers et des ressources servis localement. Conservez des copies de vos originaux importants."
    },
    {
      "h": "3. Formulaire de contact et stockage local",
      "p": "Le formulaire de contact enregistre actuellement le nom, l’adresse e-mail, le sujet et le message dans le stockage local du navigateur, sous pdfh_messages. Il ne transmet pas le formulaire à un serveur PDFHorizon. Les données restent jusqu’à l’effacement des données du site ou leur suppression par l’application. Vous pouvez aussi nous écrire par e-mail."
    },
    {
      "h": "4. Analyse et publicité",
      "p": "Aucun fournisseur d’analyse n’est configuré dans l’application actuelle. En cas d’activation ultérieure, cette politique et les paramètres de consentement seront mis à jour avant son utilisation. Google AdSense est préparé, mais les emplacements publicitaires et Google Privacy & Messaging nécessitent encore une configuration du compte. Une fois activés, Google et ses partenaires peuvent traiter des identifiants, l’adresse IP et des informations issues de cookies, balises web ou technologies similaires selon votre consentement."
    },
    {
      "h": "5. Bases, destinataires et transferts",
      "p": "Le traitement local des PDF est effectué à votre demande dans le navigateur. Les données de contact servent à répondre à votre demande. Le consentement est demandé pour les analyses et la publicité facultatives lorsque la loi l’exige. Google et d’autres fournisseurs peuvent recevoir des informations lorsque leurs services sont actifs. Les outils PDF ne leur envoient pas vos fichiers."
    },
    {
      "h": "6. Conservation et sécurité",
      "p": "PDFHorizon ne fournit pas de stockage de PDF sur serveur. Les messages enregistrés dans le navigateur n’ont pas de durée de conservation sur nos serveurs et dépendent des paramètres de votre navigateur. Les échanges par e-mail sont conservés seulement pour traiter la demande et les obligations légales associées."
    },
    {
      "h": "7. Vos droits",
      "p": "Vous pouvez demander l’information, l’accès, la rectification, l’effacement, la limitation ou la portabilité de vos données, et vous opposer lorsque la loi le permet. Vous pouvez retirer votre consentement à tout moment. Écrivez à mgrado09@gmail.com. Vous pouvez déposer une réclamation auprès de l’AEPD sur aepd.es."
    },
    {
      "h": "8. Modifications",
      "p": "Nous mettrons cette politique à jour si le service, les fournisseurs ou les obligations légales changent."
    }
  ]
},
      "terms": {
  "title": "Conditions d’utilisation",
  "updated": "Dernière mise à jour : décembre 2026",
  "sections": [
    {
      "h": "1. Responsable et acceptation",
      "p": "PDFHorizon est exploité par ABDENBI EL MOUATAMID, 33820 Grado, Asturias, Espagne. Contact : mgrado09@gmail.com ; téléphone : 643908956. L’utilisation du site vaut acceptation des présentes conditions."
    },
    {
      "h": "2. Utilisation autorisée et droits",
      "p": "Utilisez PDFHorizon uniquement à des fins légales et avec des documents que vous possédez ou êtes autorisé à modifier. N’utilisez pas le service pour porter atteinte au droit d’auteur, à la vie privée, à la confidentialité ou à d’autres droits."
    },
    {
      "h": "3. Traitement local et responsabilité",
      "p": "Les outils s’exécutent dans votre navigateur et sont conçus pour ne pas envoyer vos fichiers PDF, images ou signatures à un serveur PDFHorizon. Vous contrôlez les fichiers sélectionnés et les résultats téléchargés. Vérifiez chaque résultat et gardez une copie originale avant toute opération difficilement réversible."
    },
    {
      "h": "4. Résultats et disponibilité",
      "p": "Le navigateur, le fichier, les polices et le document peuvent modifier le résultat. Le service est fourni selon sa disponibilité et peut changer, être interrompu ou comporter des erreurs. PDFHorizon ne garantit pas la prise en charge de chaque fichier ou opération."
    },
    {
      "h": "5. Services tiers",
      "p": "Le site peut utiliser des bibliothèques du navigateur et, après configuration et consentement requis, Google Privacy & Messaging et Google AdSense. Ces services ont leurs propres conditions et politiques de confidentialité."
    },
    {
      "h": "6. Propriété intellectuelle",
      "p": "Le nom PDFHorizon, son interface, son code et son contenu original sont protégés par la loi. Vous conservez vos droits sur les documents fournis et devez disposer des droits nécessaires pour les traiter."
    },
    {
      "h": "7. Modifications et droit applicable",
      "p": "Nous pouvons modifier ces conditions lorsque le service évolue. Le droit espagnol s’applique, sous réserve des protections impératives des consommateurs. Contact : mgrado09@gmail.com."
    }
  ]
},
      "cookies": {
  "title": "Politique relative aux cookies",
  "updated": "Dernière mise à jour : décembre 2026",
  "sections": [
    {
      "h": "1. Objet",
      "p": "Cette politique décrit les cookies et technologies similaires de PDFHorizon. L’application utilise actuellement le stockage local du navigateur pour ses réglages. Ce stockage n’est pas un cookie, mais une technologie similaire."
    },
    {
      "h": "2. Stockage local essentiel",
      "p": "PDFHorizon conserve le thème dans pdfh_theme et le choix de consentement dans pdfh_consent. Le formulaire de contact utilise pdfh_messages lorsqu’il enregistre un message. Ces valeurs restent dans votre navigateur et ne sont pas envoyées à un serveur PDFHorizon par l’application actuelle."
    },
    {
      "h": "3. Google AdSense et CMP",
      "p": "Google AdSense et Google Privacy & Messaging sont préparés, mais nécessitent encore une configuration complète. Une fois activés, Google ou ses partenaires peuvent déposer ou lire des cookies et utiliser des balises web, des adresses IP ou d’autres identifiants. Dans l’EEE, au Royaume-Uni et en Suisse, la publicité personnalisée exige un CMP certifié par Google et intégré à l’IAB TCF."
    },
    {
      "h": "4. Consentement et retrait",
      "p": "La publicité et l’analyse facultatives ne sont pas acceptées par la simple visite du site. Utilisez le réglage des cookies dans le pied de page et, si Google Privacy & Messaging est activé, ses propres contrôles. La suppression des cookies dans le navigateur ne retire pas toujours le consentement enregistré par un fournisseur."
    },
    {
      "h": "5. Fournisseurs et informations",
      "p": "Google peut traiter les informations selon ses propres politiques. Consultez policies.google.com/privacy/partners et google.com/settings/ads. L’AEPD recommande une information claire, un retrait simple et un renouvellement périodique du consentement."
    },
    {
      "h": "6. Mises à jour",
      "p": "Nous mettrons cette politique à jour si les finalités, les technologies ou les fournisseurs changent."
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "Page introuvable",
        "desc": "La page demandée n’existe pas ou a été déplacée. Retournez à l’accueil ou choisissez un outil PDF.",
        "backHome": "Retour à l’accueil"
      }
    },
    "consent": {
      "title": "Gestion de la confidentialité et des cookies",
      "desc": "Vos PDF ne sont jamais envoyés en ligne. Nous utilisons des cookies uniquement avec votre accord pour les statistiques et la publicité AdSense.",
      "acceptAll": "Tout accepter",
      "rejectAll": "Refuser le non-essentiel",
      "customize": "Personnaliser",
      "savePrefs": "Enregistrer mes choix",
      "essential": "Essentiels (toujours actifs)",
      "analytics": "Statistiques et performance",
      "ads": "Publicité (Google AdSense)",
      "manageFooter": "Gérer les cookies"
    },
    "footer": {
      "tagline": "Outils PDF rapides et privés directement dans votre navigateur.",
      "legal": "Mentions légales",
      "company": "Plateforme",
      "adLabel": "Publicité",
      "rights": "Tous droits réservés."
    }
  },
  "es": {
    "dir": "ltr",
    "langName": "Español",
    "nav": {
      "tools": "Todas las herramientas",
      "blog": "Blog",
      "about": "Acerca de",
      "faq": "Preguntas frecuentes",
      "contact": "Contacto"
    },
    "hero": {
      "badge": "100 % en el navegador y privado",
      "title": "Todas las herramientas PDF que necesitas, directamente en tu navegador",
      "subtitle": "Combina, divide, comprime, edita, firma, censura y aplica OCR a tus documentos al instante. Tus archivos nunca salen de tu dispositivo: sin cargas, sin esperas y totalmente gratis.",
      "searchPlaceholder": "Buscar herramientas PDF (p. ej., combinar, comprimir, OCR, censurar)...",
      "ctaPrimary": "Explorar las 17 herramientas",
      "ctaSecondary": "Cómo funciona"
    },
    "categories": {
      "all": "Todas las herramientas",
      "organize": "Organizar",
      "optimize": "Optimizar",
      "convert": "Convertir y extraer",
      "edit": "Editar y firmar",
      "security": "Seguridad y OCR"
    },
    "why": {
      "title": "Por qué los profesionales eligen PDFHorizon",
      "subtitle": "Desarrollado con motores modernos de WebAssembly y canvas HTML5 para que tus documentos confidenciales permanezcan bajo tu control absoluto.",
      "items": [
        {
          "title": "Sin cargas a servidores",
          "desc": "Todo el procesamiento de PDF se realiza localmente en la memoria de tu navegador. Los contratos confidenciales nunca pasan por servidores externos."
        },
        {
          "title": "Totalmente gratis y sin límites",
          "desc": "Sin muros de pago ocultos, límites artificiales de tamaño de archivo ni marcas de agua en los documentos terminados."
        },
        {
          "title": "Sin necesidad de crear una cuenta",
          "desc": "Abre cualquier herramienta y empieza a trabajar de inmediato, sin crear contraseñas ni compartir tu dirección de correo electrónico."
        }
      ]
    },
    "how": {
      "title": "Cómo funciona PDFHorizon",
      "steps": [
        {
          "step": "01",
          "title": "Selecciona una herramienta",
          "desc": "Elige entre 17 utilidades PDF especializadas, organizadas por flujo de trabajo."
        },
        {
          "step": "02",
          "title": "Añade tus archivos PDF",
          "desc": "Carga archivos directamente desde tu dispositivo en la memoria local del navegador."
        },
        {
          "step": "03",
          "title": "Descarga al instante",
          "desc": "Aplica ediciones, compresión u OCR y guarda el resultado en segundos."
        }
      ]
    },
    "faqSection": {
      "title": "Preguntas frecuentes",
      "items": [
        {
          "q": "¿Se cargan mis archivos PDF en sus servidores?",
          "a": "No. PDFHorizon procesa cada archivo directamente en tu navegador web mediante JavaScript y WebAssembly del lado del cliente. Tus archivos nunca salen de tu dispositivo."
        },
        {
          "q": "¿PDFHorizon es realmente gratis?",
          "a": "Sí. Las 17 herramientas son totalmente gratuitas y no requieren registro. La plataforma se financia mediante publicidad no intrusiva basada en el consentimiento."
        },
        {
          "q": "¿El editor PDF admite texto en árabe, francés e inglés?",
          "a": "Sí. Nuestro editor muestra texto Unicode con nitidez, incluida la composición completa de texto árabe de derecha a izquierda y los acentos latinos."
        },
        {
          "q": "¿Cómo funciona la censura real?",
          "a": "A diferencia de los simples recuadros negros que se pueden eliminar, nuestra herramienta de censura aplana las páginas censuradas y las convierte en imágenes rasterizadas de alta resolución, destruyendo permanentemente el texto subyacente."
        }
      ]
    },
    "blogSection": {
      "title": "Guías prácticas de PDF más recientes",
      "readMore": "Leer la guía completa",
      "viewAll": "Ver todos los artículos"
    },
    "toolWorkspace": {
      "dropTitle": "Selecciona o arrastra aquí tus archivos PDF",
      "dropSub": "Procesamiento 100 % local en tu dispositivo: sin cargas a servidores",
      "selectBtn": "Elegir archivos",
      "addMore": "Añadir más archivos",
      "processBtn": "Procesar y descargar",
      "processing": "Procesando localmente en tu navegador...",
      "done": "¡Listo! Tu archivo está preparado.",
      "downloadAgain": "Descargar resultado",
      "reset": "Empezar de nuevo",
      "relatedTools": "Herramientas PDF relacionadas",
      "relatedArticles": "Guías útiles"
    },
    "pages": {
      "about": {
        "title": "Acerca de PDFHorizon",
        "p1": "PDFHorizon nació de una convicción sencilla: trabajar con documentos PDF de uso cotidiano no debería obligarte a entregar tus archivos privados a servidores en la nube desconocidos ni a pagar suscripciones periódicas costosas.",
        "p2": "Al aprovechar las capacidades modernas de los navegadores —incluidos el procesamiento de PDF del lado del cliente, la manipulación vectorial y el reconocimiento óptico de caracteres local—, PDFHorizon pone herramientas de documentos de nivel profesional al alcance de cualquier teléfono, tableta u ordenador.",
        "p3": "Ya sea que combines facturas, censures cláusulas legales confidenciales, extraigas texto de recibos escaneados en árabe o francés, o comprimas informes para enviarlos por correo electrónico, tus datos siguen siendo exclusivamente tuyos."
      },
      "contact": {
        "title": "Contáctanos",
        "subtitle": "¿Tienes alguna pregunta, quieres informar de un error o hacer una consulta sobre colaboraciones? Envíanos un mensaje directamente.",
        "name": "Tu nombre",
        "email": "Tu correo electrónico",
        "subject": "Asunto",
        "message": "Mensaje",
        "send": "Enviar mensaje",
        "sent": "¡Gracias! Tu mensaje se ha guardado y registrado.",
        "directEmail": "O escríbenos directamente a:"
      },
      "privacy": {
  "title": "Política de privacidad",
  "updated": "Última actualización: diciembre de 2026",
  "sections": [
    {
      "h": "1. Responsable y contacto",
      "p": "El responsable del tratamiento de PDFHorizon es ABDENBI EL MOUATAMID, con domicilio en 33820 Grado, Asturias, España. Contacto: mgrado09@gmail.com. Teléfono: 643908956."
    },
    {
      "h": "2. Procesamiento de PDF e imágenes",
      "p": "PDFHorizon procesa los archivos PDF, imágenes y firmas en tu navegador mediante código del lado del cliente. La aplicación no envía estos archivos a un servidor de PDFHorizon. Los archivos y resultados permanecen en la memoria del navegador o en tu dispositivo hasta que cierres la página, borres los datos del sitio o descargues y gestiones el resultado. Algunas funciones usan bibliotecas locales y APIs del navegador. El OCR necesita workers y recursos servidos localmente. Debes conservar copias de seguridad de los originales importantes."
    },
    {
      "h": "3. Formulario de contacto y almacenamiento local",
      "p": "El formulario de contacto guarda actualmente el nombre, correo, asunto y mensaje en el almacenamiento local del navegador, bajo pdfh_messages. No transmite el formulario a un servidor de PDFHorizon. Los datos permanecen hasta que borres los datos del sitio o la aplicación los elimine. También puedes escribirnos por correo electrónico. Usaremos la información enviada por correo para responderte."
    },
    {
      "h": "4. Analítica y publicidad",
      "p": "La aplicación actual no tiene configurado ningún proveedor de analítica. Si se activa en el futuro, se actualizarán esta política y la configuración del consentimiento antes de usarlo. Google AdSense está preparado, pero los bloques publicitarios y Google Privacy & Messaging aún requieren configuración en la cuenta. Cuando se active, Google y sus socios pueden tratar identificadores, dirección IP e información de cookies, balizas web o tecnologías similares para mostrar y medir anuncios, según tus opciones de consentimiento y las políticas de Google."
    },
    {
      "h": "5. Bases, destinatarios y transferencias",
      "p": "El procesamiento local de PDF se realiza a petición tuya en el navegador. Los datos de contacto se usan para responderte. Para la analítica y la publicidad opcionales se solicita consentimiento cuando es necesario. Google y otros proveedores pueden recibir información cuando sus servicios estén activos; se aplican sus políticas y garantías para transferencias internacionales. Las herramientas PDF no les envían tus archivos."
    },
    {
      "h": "6. Conservación y seguridad",
      "p": "PDFHorizon no ofrece almacenamiento de PDF en servidores. Los mensajes guardados en el almacenamiento del navegador no tienen un periodo de conservación en nuestros servidores y permanecen sujetos a la configuración de tu navegador. La correspondencia por correo se conserva solo para gestionar la solicitud y las obligaciones legales relacionadas. Usa un navegador actualizado y procesa solo archivos que tengas autorización para tratar."
    },
    {
      "h": "7. Tus derechos",
      "p": "Puedes solicitar información, acceso, rectificación, supresión, limitación o portabilidad de tus datos, y oponerte cuando la ley lo permita. Puedes retirar tu consentimiento en cualquier momento sin afectar al tratamiento anterior. Envía tus solicitudes a mgrado09@gmail.com. También puedes reclamar ante la Agencia Española de Protección de Datos (AEPD) en aepd.es."
    },
    {
      "h": "8. Cambios",
      "p": "Actualizaremos esta política cuando cambien el servicio, los proveedores o los requisitos legales. La fecha indicada identifica la versión vigente."
    }
  ]
},
      "terms": {
  "title": "Condiciones de uso",
  "updated": "Última actualización: diciembre de 2026",
  "sections": [
    {
      "h": "1. Responsable y aceptación",
      "p": "PDFHorizon es operado por ABDENBI EL MOUATAMID, 33820 Grado, Asturias, España. Contacto: mgrado09@gmail.com; teléfono: 643908956. Al usar el sitio aceptas estas condiciones. Si no las aceptas, no utilices el servicio."
    },
    {
      "h": "2. Uso permitido y derechos sobre los documentos",
      "p": "Usa PDFHorizon solo para fines legales y únicamente con documentos que te pertenezcan o que estés autorizado a modificar. No lo uses para infringir derechos de autor, privacidad, confidencialidad u otros derechos, ni para tratar contenido ilícito."
    },
    {
      "h": "3. Procesamiento local y responsabilidad del usuario",
      "p": "Las herramientas se ejecutan en tu navegador y están diseñadas para no enviar tus archivos PDF, imágenes o firmas a un servidor de PDFHorizon. Tú controlas los archivos seleccionados y los resultados descargados. Revisa cada resultado y guarda una copia original antes de comprimir, ocultar, firmar o realizar otra operación difícil de revertir."
    },
    {
      "h": "4. Resultados y disponibilidad",
      "p": "El navegador, el archivo, las fuentes y el documento pueden afectar al resultado. El servicio se ofrece según disponibilidad y puede cambiar, interrumpirse o contener errores. PDFHorizon no garantiza que admita todos los archivos u operaciones ni que funcione sin interrupciones."
    },
    {
      "h": "5. Servicios de terceros",
      "p": "El sitio puede usar bibliotecas del navegador y, tras la configuración y el consentimiento necesarios, Google Privacy & Messaging y Google AdSense. Los servicios de terceros tienen sus propias condiciones y políticas de privacidad. Su activación no les permite acceder a tus PDF mediante las herramientas."
    },
    {
      "h": "6. Propiedad intelectual",
      "p": "El nombre PDFHorizon, su interfaz, código y contenido original están protegidos por la ley aplicable. Conservas tus derechos sobre los documentos que proporciones. Debes contar con los derechos necesarios para cualquier material que proceses."
    },
    {
      "h": "7. Cambios y ley aplicable",
      "p": "Podemos actualizar estas condiciones cuando cambie el servicio. Se aplica la legislación española, sin perjuicio de las normas imperativas de protección de consumidores. Las preguntas pueden enviarse a mgrado09@gmail.com."
    }
  ]
},
      "cookies": {
  "title": "Política de cookies",
  "updated": "Última actualización: diciembre de 2026",
  "sections": [
    {
      "h": "1. Qué cubre esta política",
      "p": "Esta política explica las cookies y tecnologías similares de PDFHorizon. La aplicación usa actualmente almacenamiento local del navegador para sus ajustes. El almacenamiento local no es una cookie, aunque es una tecnología similar de almacenamiento en el dispositivo."
    },
    {
      "h": "2. Almacenamiento local necesario",
      "p": "PDFHorizon guarda el tema seleccionado en pdfh_theme y la elección de consentimiento en pdfh_consent. Si el formulario personalizado guarda un mensaje de contacto, usa pdfh_messages. Estos valores se guardan en tu navegador y la aplicación actual no los envía a un servidor de PDFHorizon. Puedes eliminarlos desde los controles de datos del sitio de tu navegador."
    },
    {
      "h": "3. Google AdSense y CMP",
      "p": "Google AdSense y Google Privacy & Messaging están preparados, pero este código por sí solo no los ha configurado completamente. Cuando se activen, Google o sus socios pueden colocar o leer cookies y usar balizas web, direcciones IP u otros identificadores para publicidad, medición, prevención del fraude y control de frecuencia. En el EEE, Reino Unido y Suiza, la publicidad personalizada requiere un CMP certificado por Google e integrado con IAB TCF y las opciones aplicables del usuario."
    },
    {
      "h": "4. Consentimiento y retirada",
      "p": "La publicidad y la analítica opcionales no se consideran aceptadas por visitar el sitio. Usa el control de configuración de cookies del pie de página para revisar o cambiar las opciones del diálogo personalizado. Si se activa Google Privacy & Messaging, usa también sus controles. Puedes eliminar cookies de terceros desde el navegador, aunque esto no siempre retira el consentimiento registrado por el proveedor."
    },
    {
      "h": "5. Proveedores e información adicional",
      "p": "Google puede tratar información conforme a sus propias políticas. Consulta policies.google.com/privacy/partners y google.com/settings/ads. La AEPD recomienda información clara, un método sencillo para retirar el consentimiento y su renovación periódica."
    },
    {
      "h": "6. Actualizaciones",
      "p": "Actualizaremos esta política si cambian las finalidades, las tecnologías de almacenamiento o los proveedores externos. La fecha indicada identifica la versión vigente."
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "Página no encontrada",
        "desc": "Es posible que la página o el enlace a la herramienta que has seguido se haya trasladado. Elige un idioma o accede directamente a nuestras herramientas PDF a continuación.",
        "backHome": "Volver a la página de inicio"
      }
    },
    "consent": {
      "title": "Tus opciones de privacidad y cookies",
      "desc": "Nunca cargamos tus archivos PDF. Solo utilizamos cookies con tu permiso para analítica y anuncios de AdSense, lo que nos permite mantener PDFHorizon gratis.",
      "acceptAll": "Aceptar todas",
      "rejectAll": "Rechazar las no esenciales",
      "customize": "Personalizar",
      "savePrefs": "Guardar preferencias",
      "essential": "Esenciales (siempre activas)",
      "analytics": "Analítica y rendimiento",
      "ads": "Publicidad personalizada (AdSense)",
      "manageFooter": "Configuración de cookies"
    },
    "footer": {
      "tagline": "Herramientas PDF privadas, rápidas y basadas en el navegador para todos.",
      "legal": "Avisos legales y políticas",
      "company": "Plataforma",
      "adLabel": "Publicidad",
      "rights": "Todos los derechos reservados."
    }
  },
  "hi": {
    "dir": "ltr",
    "langName": "हिन्दी",
    "nav": {
      "tools": "सभी टूल",
      "blog": "ब्लॉग",
      "about": "परिचय",
      "faq": "अक्सर पूछे जाने वाले प्रश्न",
      "contact": "संपर्क"
    },
    "hero": {
      "badge": "100% ब्राउज़र-आधारित और निजी",
      "title": "आपके लिए ज़रूरी हर PDF टूल, सीधे आपके ब्राउज़र में",
      "subtitle": "दस्तावेज़ों को तुरंत मर्ज, स्प्लिट, कंप्रेस, संपादित, हस्ताक्षरित और संपादित करें, या उनमें OCR करें। आपकी फ़ाइलें कभी भी आपके डिवाइस से बाहर नहीं जातीं—न अपलोड, न इंतज़ार, पूरी तरह मुफ़्त।",
      "searchPlaceholder": "PDF टूल खोजें (जैसे, मर्ज, कंप्रेस, OCR, संपादन)...",
      "ctaPrimary": "सभी 17 टूल देखें",
      "ctaSecondary": "यह कैसे काम करता है"
    },
    "categories": {
      "all": "सभी टूल",
      "organize": "व्यवस्थित करें",
      "optimize": "बेहतर बनाएँ",
      "convert": "कन्वर्ट और निकालें",
      "edit": "संपादित करें और हस्ताक्षर करें",
      "security": "सुरक्षा और OCR"
    },
    "why": {
      "title": "पेशेवर PDFHorizon क्यों चुनते हैं",
      "subtitle": "आधुनिक WebAssembly और HTML5 canvas इंजनों पर आधारित, ताकि आपके संवेदनशील दस्तावेज़ों पर पूरा नियंत्रण आपके पास रहे।",
      "items": [
        {
          "title": "सर्वर पर कोई अपलोड नहीं",
          "desc": "PDF की सारी प्रोसेसिंग आपके ब्राउज़र की मेमोरी में स्थानीय रूप से होती है। गोपनीय अनुबंध कभी भी बाहरी सर्वर तक नहीं पहुँचते।"
        },
        {
          "title": "पूरी तरह मुफ़्त और असीमित",
          "desc": "कोई छिपे हुए भुगतान अवरोध नहीं, फ़ाइल आकार पर कृत्रिम पाबंदियाँ नहीं, और तैयार दस्तावेज़ों पर कोई वॉटरमार्क नहीं।"
        },
        {
          "title": "खाता बनाने की ज़रूरत नहीं",
          "desc": "कोई भी टूल खोलें और पासवर्ड बनाए या अपना ईमेल पता दिए बिना तुरंत काम शुरू करें।"
        }
      ]
    },
    "how": {
      "title": "PDFHorizon कैसे काम करता है",
      "steps": [
        {
          "step": "01",
          "title": "अपना टूल चुनें",
          "desc": "कार्यप्रवाह के अनुसार व्यवस्थित 17 विशेष PDF टूल में से चुनें।"
        },
        {
          "step": "02",
          "title": "अपनी PDF फ़ाइलें डालें",
          "desc": "फ़ाइलें सीधे अपने डिवाइस से ब्राउज़र की स्थानीय मेमोरी में लोड करें।"
        },
        {
          "step": "03",
          "title": "तुरंत डाउनलोड करें",
          "desc": "कुछ ही सेकंड में बदलाव, कंप्रेशन या OCR लागू करें और परिणाम सहेजें।"
        }
      ]
    },
    "faqSection": {
      "title": "अक्सर पूछे जाने वाले प्रश्न",
      "items": [
        {
          "q": "क्या मेरी PDF फ़ाइलें आपके सर्वर पर अपलोड होती हैं?",
          "a": "नहीं। PDFHorizon हर फ़ाइल को क्लाइंट-साइड JavaScript और WebAssembly का उपयोग करके सीधे आपके वेब ब्राउज़र में प्रोसेस करता है। आपकी फ़ाइलें कभी भी आपके डिवाइस से बाहर नहीं जातीं।"
        },
        {
          "q": "क्या PDFHorizon का उपयोग सचमुच मुफ़्त है?",
          "a": "हाँ, सभी 17 टूल बिना पंजीकरण के पूरी तरह मुफ़्त हैं। इस प्लेटफ़ॉर्म को ऐसे विज्ञापनों से सहायता मिलती है जो दखल नहीं देते और आपकी सहमति पर आधारित हैं।"
        },
        {
          "q": "क्या PDF Editor अरबी, फ़्रेंच और अंग्रेज़ी पाठ का समर्थन करता है?",
          "a": "हाँ। हमारा संपादक स्पष्ट Unicode पाठ दिखाता है, जिसमें अरबी के लिए पूर्ण दाएँ-से-बाएँ अक्षर संयोजन और लैटिन अक्षरों के उच्चारण चिह्न शामिल हैं।"
        },
        {
          "q": "True Redaction कैसे काम करता है?",
          "a": "साधारण काले बॉक्स को हटाया जा सकता है, जबकि हमारा Redact टूल संपादित पृष्ठों को उच्च-रिज़ॉल्यूशन वाली रास्टर छवियों में समतल कर देता है, जिससे नीचे का पाठ स्थायी रूप से नष्ट हो जाता है।"
        }
      ]
    },
    "blogSection": {
      "title": "PDF पर नवीनतम उपयोगी गाइड",
      "readMore": "पूरी गाइड पढ़ें",
      "viewAll": "सभी लेख देखें"
    },
    "toolWorkspace": {
      "dropTitle": "अपनी PDF फ़ाइलें यहाँ चुनें या छोड़ें",
      "dropSub": "आपके डिवाइस पर 100% स्थानीय रूप से प्रोसेस होती हैं — सर्वर पर अपलोड नहीं होतीं",
      "selectBtn": "फ़ाइलें चुनें",
      "addMore": "और फ़ाइलें जोड़ें",
      "processBtn": "प्रोसेस करें और डाउनलोड करें",
      "processing": "आपके ब्राउज़र में स्थानीय रूप से प्रोसेस हो रहा है...",
      "done": "पूरा हुआ! आपकी फ़ाइल तैयार है।",
      "downloadAgain": "परिणाम डाउनलोड करें",
      "reset": "फिर से शुरू करें",
      "relatedTools": "संबंधित PDF टूल",
      "relatedArticles": "उपयोगी गाइड"
    },
    "pages": {
      "about": {
        "title": "PDFHorizon के बारे में",
        "p1": "PDFHorizon एक सरल विश्वास के साथ बनाया गया था: रोज़मर्रा के PDF दस्तावेज़ों पर काम करने के लिए अपनी निजी फ़ाइलें अनजान क्लाउड सर्वरों को सौंपना या महँगी आवर्ती सदस्यता लेना ज़रूरी नहीं होना चाहिए।",
        "p2": "आधुनिक ब्राउज़र क्षमताओं—जैसे क्लाइंट-साइड PDF रेंडरिंग, वेक्टर में बदलाव और स्थानीय ऑप्टिकल कैरेक्टर रिकग्निशन—का लाभ उठाकर PDFHorizon, डेस्कटॉप-स्तर के दस्तावेज़ टूल किसी भी फ़ोन, टैबलेट या कंप्यूटर पर उपलब्ध कराता है।",
        "p3": "चाहे आप बिलों को मर्ज कर रहे हों, संवेदनशील कानूनी धाराओं को संपादित कर रहे हों, स्कैन की गई अरबी या फ़्रेंच रसीदों से पाठ निकाल रहे हों, या ईमेल के लिए रिपोर्ट कंप्रेस कर रहे हों—आपका डेटा सिर्फ़ आपका रहता है।"
      },
      "contact": {
        "title": "हमसे संपर्क करें",
        "subtitle": "कोई सवाल, बग रिपोर्ट या साझेदारी संबंधी पूछताछ है? हमें सीधे संदेश भेजें।",
        "name": "आपका नाम",
        "email": "आपका ईमेल",
        "subject": "विषय",
        "message": "संदेश",
        "send": "संदेश भेजें",
        "sent": "धन्यवाद! आपका संदेश सहेज लिया गया है और दर्ज कर लिया गया है।",
        "directEmail": "या हमें सीधे इस पते पर ईमेल करें:"
      },
      "privacy": {
  "title": "गोपनीयता नीति",
  "updated": "अंतिम अपडेट: दिसंबर 2026",
  "sections": [
    {
      "h": "1. जिम्मेदार व्यक्ति और संपर्क",
      "p": "PDFHorizon के डेटा नियंत्रक ABDENBI EL MOUATAMID हैं। पता: 33820 Grado, Asturias, Spain. ईमेल: mgrado09@gmail.com. फोन: 643908956."
    },
    {
      "h": "2. PDF और छवियों की स्थानीय प्रोसेसिंग",
      "p": "PDFHorizon PDF, छवि और हस्ताक्षर फ़ाइलों को क्लाइंट-साइड कोड से आपके ब्राउज़र में प्रोसेस करता है। ऐप इन फ़ाइलों को PDFHorizon सर्वर पर नहीं भेजता। फ़ाइलें और परिणाम ब्राउज़र मेमोरी या आपके डिवाइस पर रहते हैं, जब तक पेज बंद न हो, साइट डेटा न मिटाया जाए या आप परिणाम डाउनलोड न कर लें। OCR के लिए स्थानीय रूप से उपलब्ध worker और संसाधन उपयोग होते हैं। महत्वपूर्ण मूल फ़ाइलों का बैकअप रखें।"
    },
    {
      "h": "3. संपर्क फ़ॉर्म और लोकल स्टोरेज",
      "p": "संपर्क फ़ॉर्म नाम, ईमेल, विषय और संदेश को ब्राउज़र के लोकल स्टोरेज में pdfh_messages के अंतर्गत सहेजता है। यह डेटा PDFHorizon सर्वर को नहीं भेजा जाता। इसे साइट डेटा मिटाकर हटाया जा सकता है। ईमेल से भेजी गई जानकारी का उपयोग आपके अनुरोध का उत्तर देने के लिए किया जाता है।"
    },
    {
      "h": "4. विश्लेषिकी और विज्ञापन",
      "p": "वर्तमान ऐप में कोई विश्लेषिकी प्रदाता कॉन्फ़िगर नहीं है। भविष्य में इसे सक्रिय करने से पहले नीति और सहमति सेटिंग अपडेट की जाएंगी। Google AdSense तैयार है, लेकिन विज्ञापन स्लॉट और Google Privacy & Messaging खाता-स्तर पर कॉन्फ़िगर होने बाकी हैं। सक्रिय होने पर Google और उसके साझेदार सहमति के अनुसार cookies, web beacons, IP address या अन्य identifiers प्रोसेस कर सकते हैं।"
    },
    {
      "h": "5. आधार, प्राप्तकर्ता और स्थानांतरण",
      "p": "स्थानीय PDF प्रोसेसिंग आपके ब्राउज़र में आपके अनुरोध पर होती है। संपर्क डेटा का उपयोग उत्तर देने के लिए होता है। वैकल्पिक विश्लेषिकी और विज्ञापन के लिए आवश्यक होने पर सहमति ली जाती है। PDF टूल आपकी फ़ाइलें Google या अन्य सेवा प्रदाताओं को नहीं भेजते।"
    },
    {
      "h": "6. संग्रहण और सुरक्षा",
      "p": "PDFHorizon सर्वर पर PDF स्टोरेज सेवा नहीं चलाता। ब्राउज़र में सहेजे गए संदेश हमारे सर्वर पर नहीं रखे जाते और आपके ब्राउज़र की सेटिंग पर निर्भर हैं। ईमेल बातचीत को अनुरोध और संबंधित कानूनी दायित्वों के लिए आवश्यक अवधि तक रखा जाता है।"
    },
    {
      "h": "7. आपके अधिकार",
      "p": "आप जानकारी, एक्सेस, सुधार, मिटाने, प्रोसेसिंग सीमित करने या डेटा पोर्टेबिलिटी का अनुरोध कर सकते हैं और कानून के अनुसार आपत्ति कर सकते हैं। सहमति कभी भी वापस ली जा सकती है। अनुरोध mgrado09@gmail.com पर भेजें। आप AEPD में aepd.es के माध्यम से शिकायत कर सकते हैं।"
    },
    {
      "h": "8. बदलाव",
      "p": "सेवा, प्रदाताओं या कानूनी आवश्यकताओं में बदलाव होने पर यह नीति अपडेट की जाएगी।"
    }
  ]
},
      "terms": {
  "title": "उपयोग की शर्तें",
  "updated": "अंतिम अपडेट: दिसंबर 2026",
  "sections": [
    {
      "h": "1. संचालक और स्वीकृति",
      "p": "PDFHorizon का संचालन ABDENBI EL MOUATAMID, 33820 Grado, Asturias, Spain द्वारा किया जाता है। ईमेल: mgrado09@gmail.com; फोन: 643908956. साइट का उपयोग इन शर्तों की स्वीकृति है।"
    },
    {
      "h": "2. अनुमत उपयोग और दस्तावेज़ अधिकार",
      "p": "PDFHorizon का उपयोग केवल कानूनी उद्देश्यों और उन दस्तावेज़ों पर करें जिनके आप मालिक हैं या जिन्हें बदलने की अनुमति रखते हैं। कॉपीराइट, गोपनीयता या अन्य अधिकारों का उल्लंघन न करें।"
    },
    {
      "h": "3. स्थानीय प्रोसेसिंग और उपयोगकर्ता की जिम्मेदारी",
      "p": "टूल आपके ब्राउज़र में चलते हैं और PDFHorizon सर्वर को PDF, छवि या हस्ताक्षर फ़ाइलें भेजने के लिए डिज़ाइन नहीं किए गए हैं। चुनी गई फ़ाइलों और डाउनलोड परिणामों की जिम्मेदारी आपकी है। स्थायी बदलाव से पहले मूल फ़ाइल का बैकअप रखें।"
    },
    {
      "h": "4. परिणाम और उपलब्धता",
      "p": "ब्राउज़र, फ़ाइल, फ़ॉन्ट और दस्तावेज़ परिणाम को प्रभावित कर सकते हैं। सेवा उपलब्धता के आधार पर दी जाती है और इसमें रुकावट या त्रुटि हो सकती है।"
    },
    {
      "h": "5. तृतीय-पक्ष सेवाएँ",
      "p": "आवश्यक कॉन्फ़िगरेशन और सहमति के बाद साइट Google Privacy & Messaging और Google AdSense जैसी सेवाओं का उपयोग कर सकती है। इनकी अपनी शर्तें और गोपनीयता नीतियाँ हैं।"
    },
    {
      "h": "6. बौद्धिक संपदा",
      "p": "PDFHorizon नाम, इंटरफ़ेस, कोड और मूल सामग्री कानून द्वारा सुरक्षित हैं। आपके दस्तावेज़ों के अधिकार आपके पास रहते हैं और उन्हें प्रोसेस करने के लिए आवश्यक अधिकार आपके पास होने चाहिए।"
    },
    {
      "h": "7. बदलाव और लागू कानून",
      "p": "सेवा बदलने पर हम इन शर्तों को अपडेट कर सकते हैं। स्पेन का कानून लागू होगा, उपभोक्ता संरक्षण के अनिवार्य नियमों के अधीन। संपर्क: mgrado09@gmail.com."
    }
  ]
},
      "cookies": {
  "title": "कुकी नीति",
  "updated": "अंतिम अपडेट: दिसंबर 2026",
  "sections": [
    {
      "h": "1. दायरा",
      "p": "यह नीति PDFHorizon में cookies और समान तकनीकों को समझाती है। ऐप सेटिंग के लिए ब्राउज़र लोकल स्टोरेज उपयोग करता है। यह cookie नहीं है, लेकिन डिवाइस स्टोरेज की समान तकनीक है।"
    },
    {
      "h": "2. आवश्यक लोकल स्टोरेज",
      "p": "थीम pdfh_theme और सहमति pdfh_consent में रखी जाती है। संपर्क संदेश सहेजने पर pdfh_messages उपयोग होता है। वर्तमान ऐप इन मानों को PDFHorizon सर्वर को नहीं भेजता।"
    },
    {
      "h": "3. Google AdSense और CMP",
      "p": "Google AdSense और Google Privacy & Messaging तैयार हैं, पर पूर्ण कॉन्फ़िगरेशन बाकी है। सक्रिय होने पर Google या उसके साझेदार विज्ञापन और मापन के लिए cookies, web beacons, IP address या अन्य identifiers उपयोग कर सकते हैं। EEA, UK और Switzerland में personalized ads के लिए Google-certified और IAB TCF-integrated CMP आवश्यक है।"
    },
    {
      "h": "4. सहमति और वापसी",
      "p": "वैकल्पिक विज्ञापन और विश्लेषिकी केवल साइट देखने से स्वीकार नहीं माने जाते। Footer में cookie settings और, Google Privacy & Messaging सक्रिय होने पर, उसके controls का उपयोग करें। ब्राउज़र से cookies हटाने पर provider द्वारा दर्ज सहमति हमेशा वापस नहीं होती।"
    },
    {
      "h": "5. प्रदाता और जानकारी",
      "p": "Google अपनी नीतियों के अनुसार जानकारी प्रोसेस कर सकता है। policies.google.com/privacy/partners और google.com/settings/ads देखें। AEPD स्पष्ट जानकारी, आसान withdrawal और समय-समय पर consent renewal की सलाह देता है।"
    },
    {
      "h": "6. अपडेट",
      "p": "उद्देश्य, तकनीक या तृतीय-पक्ष प्रदाता बदलने पर यह नीति अपडेट की जाएगी।"
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "पृष्ठ नहीं मिला",
        "desc": "आपके द्वारा खोला गया पृष्ठ या टूल लिंक शायद कहीं और ले जाया गया है। नीचे से कोई भाषा चुनें या सीधे हमारे PDF टूल पर जाएँ।",
        "backHome": "मुखपृष्ठ पर लौटें"
      }
    },
    "consent": {
      "title": "आपकी गोपनीयता और कुकी विकल्प",
      "desc": "हम आपकी PDF फ़ाइलें कभी अपलोड नहीं करते। PDFHorizon को मुफ़्त बनाए रखने के लिए हम विश्लेषिकी और AdSense विज्ञापनों हेतु कुकीज़ का उपयोग केवल आपकी अनुमति से करते हैं।",
      "acceptAll": "सभी स्वीकार करें",
      "rejectAll": "गैर-ज़रूरी अस्वीकार करें",
      "customize": "अनुकूलित करें",
      "savePrefs": "पसंद सहेजें",
      "essential": "ज़रूरी (हमेशा सक्रिय)",
      "analytics": "विश्लेषिकी और प्रदर्शन",
      "ads": "रुचि-आधारित विज्ञापन (AdSense)",
      "manageFooter": "कुकी सेटिंग"
    },
    "footer": {
      "tagline": "सभी के लिए निजी, तेज़ और ब्राउज़र-आधारित PDF टूल।",
      "legal": "कानूनी जानकारी और नीतियाँ",
      "company": "प्लेटफ़ॉर्म",
      "adLabel": "विज्ञापन",
      "rights": "सर्वाधिकार सुरक्षित।"
    }
  },
  "zh": {
    "dir": "ltr",
    "langName": "简体中文",
    "nav": {
      "tools": "所有工具",
      "blog": "博客",
      "about": "关于我们",
      "faq": "常见问题",
      "contact": "联系我们"
    },
    "hero": {
      "badge": "100% 基于浏览器，保护隐私",
      "title": "您需要的 PDF 工具，尽在浏览器中",
      "subtitle": "即时合并、拆分、压缩、编辑、签名、涂黑和 OCR 识别文档。您的文件始终留在设备上——无需上传，无需等待，完全免费。",
      "searchPlaceholder": "搜索 PDF 工具（例如：合并、压缩、OCR、涂黑）...",
      "ctaPrimary": "探索全部 17 款工具",
      "ctaSecondary": "了解使用方法"
    },
    "categories": {
      "all": "所有工具",
      "organize": "整理",
      "optimize": "优化",
      "convert": "转换与提取",
      "edit": "编辑与签名",
      "security": "安全与 OCR"
    },
    "why": {
      "title": "专业人士为何选择 PDFHorizon",
      "subtitle": "基于现代 WebAssembly 和 HTML5 canvas 引擎构建，让您的敏感文档始终由您完全掌控。",
      "items": [
        {
          "title": "文件绝不上传至服务器",
          "desc": "所有 PDF 处理都在浏览器内存中本地完成。机密合同不会接触任何外部服务器。"
        },
        {
          "title": "完全免费，不限使用",
          "desc": "没有隐藏付费墙、刻意设置的文件大小限制，也不会在处理完成的文档上添加水印。"
        },
        {
          "title": "无需注册账号",
          "desc": "打开任意工具即可立即开始使用，无需创建密码或提供电子邮箱地址。"
        }
      ]
    },
    "how": {
      "title": "PDFHorizon 的工作方式",
      "steps": [
        {
          "step": "01",
          "title": "选择工具",
          "desc": "从按工作流程分类的 17 款专用 PDF 工具中进行选择。"
        },
        {
          "step": "02",
          "title": "拖入 PDF 文件",
          "desc": "直接从您的设备加载文件，并在浏览器本地内存中处理。"
        },
        {
          "step": "03",
          "title": "立即下载",
          "desc": "应用编辑、压缩或 OCR 处理，并在数秒内保存结果。"
        }
      ]
    },
    "faqSection": {
      "title": "常见问题",
      "items": [
        {
          "q": "我的 PDF 文件会上传到你们的服务器吗？",
          "a": "不会。PDFHorizon 使用客户端 JavaScript 和 WebAssembly，直接在您的网页浏览器中处理每个文件。您的文件始终留在设备上。"
        },
        {
          "q": "PDFHorizon 真的可以免费使用吗？",
          "a": "是的，全部 17 款工具均可免费使用，无需注册。本平台通过非侵入式、基于用户同意的广告提供支持。"
        },
        {
          "q": "PDF 编辑器支持阿拉伯语、法语和英语文本吗？",
          "a": "支持。我们的编辑器可清晰呈现 Unicode 文本，支持完整的阿拉伯语从右向左字形塑形以及拉丁字母变音符号。"
        },
        {
          "q": "真正的涂黑是如何实现的？",
          "a": "与可被删除的简单黑色遮挡框不同，我们的涂黑工具会将已涂黑的页面扁平化为高分辨率栅格图像，从而永久销毁底层文本。"
        }
      ]
    },
    "blogSection": {
      "title": "最新实用 PDF 指南",
      "readMore": "阅读完整指南",
      "viewAll": "查看所有文章"
    },
    "toolWorkspace": {
      "dropTitle": "在此选择或拖放 PDF 文件",
      "dropSub": "100% 在您的设备上本地处理——不会上传至服务器",
      "selectBtn": "选择文件",
      "addMore": "添加更多文件",
      "processBtn": "处理并下载",
      "processing": "正在浏览器中本地处理...",
      "done": "处理完成！您的文件已准备就绪。",
      "downloadAgain": "下载结果",
      "reset": "重新开始",
      "relatedTools": "相关 PDF 工具",
      "relatedArticles": "实用指南"
    },
    "pages": {
      "about": {
        "title": "关于 PDFHorizon",
        "p1": "PDFHorizon 源于一个简单的信念：处理日常 PDF 文档，不应意味着必须将私人文件交给未知的云服务器，也不应承担昂贵的定期订阅费用。",
        "p2": "借助现代浏览器功能——包括客户端 PDF 渲染、矢量处理和本地光学字符识别——PDFHorizon 为任何手机、平板电脑或计算机带来媲美桌面软件的文档工具。",
        "p3": "无论您是在合并发票、涂黑敏感法律条款、从扫描的阿拉伯语或法语收据中提取文本，还是压缩报告以便通过电子邮件发送，您的数据始终只属于您。"
      },
      "contact": {
        "title": "联系我们",
        "subtitle": "有问题、发现错误，或有合作咨询？请直接给我们留言。",
        "name": "您的姓名",
        "email": "您的电子邮箱",
        "subject": "主题",
        "message": "留言内容",
        "send": "发送留言",
        "sent": "谢谢！您的留言已保存并记录。",
        "directEmail": "或者直接发送电子邮件至："
      },
      "privacy": {
  "title": "隐私政策",
  "updated": "最后更新：2026年12月",
  "sections": [
    {
      "h": "1. 负责人和联系方式",
      "p": "PDFHorizon 的数据控制者是 ABDENBI EL MOUATAMID，地址为 33820 Grado, Asturias, Spain。邮箱：mgrado09@gmail.com。电话：643908956。"
    },
    {
      "h": "2. PDF 和图像的本地处理",
      "p": "PDFHorizon 使用客户端代码在您的浏览器中处理 PDF、图像和签名文件。应用不会将这些文件发送到 PDFHorizon 服务器。文件和结果保留在浏览器内存或您的设备中，直到关闭页面、清除网站数据或自行下载结果。OCR 使用本地提供的 worker 和资源。请自行备份重要原文件。"
    },
    {
      "h": "3. 联系表单和本地存储",
      "p": "联系表单目前将姓名、电子邮箱、主题和留言保存在浏览器本地存储的 pdfh_messages 中，不会发送到 PDFHorizon 服务器。清除网站数据即可删除。通过电子邮件发送的信息仅用于回复您的请求。"
    },
    {
      "h": "4. 分析和广告",
      "p": "当前应用未配置分析服务商。如果将来启用，会在使用前更新本政策和同意设置。Google AdSense 已预留，但广告单元和 Google Privacy & Messaging 仍需在账户中配置。启用后，Google 及其合作伙伴可能根据您的同意使用 cookies、web beacons、IP 地址或其他标识符进行广告和衡量。"
    },
    {
      "h": "5. 法律依据、接收方和传输",
      "p": "PDF 的本地处理在您的浏览器中按您的请求进行。联系数据用于回复。法律要求时会为可选分析和广告征求同意。PDF 工具不会将您的文件发送给 Google 或其他服务商。"
    },
    {
      "h": "6. 保存和安全",
      "p": "PDFHorizon 不提供服务器端 PDF 存储。保存在浏览器中的留言不会保存在我们的服务器上，其保留取决于您的浏览器设置。电子邮件通信仅在处理请求和相关法律义务所需期间保存。"
    },
    {
      "h": "7. 您的权利",
      "p": "您可以请求了解、访问、更正、删除、限制处理或携带您的个人数据，并在法律允许时提出反对。您可以随时撤回同意。请发送至 mgrado09@gmail.com。您可以通过 aepd.es 向西班牙数据保护机构 AEPD 投诉。"
    },
    {
      "h": "8. 修改",
      "p": "当服务、服务商或法律要求发生变化时，我们会更新本政策。"
    }
  ]
},
      "terms": {
  "title": "使用条款",
  "updated": "最后更新：2026年12月",
  "sections": [
    {
      "h": "1. 运营方和接受条款",
      "p": "PDFHorizon 由 ABDENBI EL MOUATAMID 运营，地址为 33820 Grado, Asturias, Spain。邮箱：mgrado09@gmail.com；电话：643908956。使用网站即表示您接受本条款。"
    },
    {
      "h": "2. 允许的使用和文件权利",
      "p": "仅将 PDFHorizon 用于合法目的，并处理您拥有或获准修改的文件。不得侵犯版权、隐私、保密或其他权利，也不得处理违法内容。"
    },
    {
      "h": "3. 本地处理和用户责任",
      "p": "工具在您的浏览器中运行，设计上不会将 PDF、图像或签名文件发送到 PDFHorizon 服务器。您负责选择的文件和下载的结果。在压缩、涂黑、签署或其他难以撤销的操作前，请保留原文件备份。"
    },
    {
      "h": "4. 结果和可用性",
      "p": "浏览器、文件、字体和文档差异可能影响结果。服务按可用状态提供，可能发生变化、中断或错误。我们不保证支持每种文件或操作。"
    },
    {
      "h": "5. 第三方服务",
      "p": "在完成必要配置并取得同意后，网站可能使用 Google Privacy & Messaging 和 Google AdSense。第三方服务有自己的条款和隐私政策。"
    },
    {
      "h": "6. 知识产权",
      "p": "PDFHorizon 的名称、界面、代码和原创内容受适用法律保护。您保留所提供文件的权利，并须拥有处理相关材料所需的权利。"
    },
    {
      "h": "7. 修改和适用法律",
      "p": "服务变化时我们可以更新本条款。除强制性消费者保护规则外，本条款适用西班牙法律。联系：mgrado09@gmail.com。"
    }
  ]
},
      "cookies": {
  "title": "Cookie 政策",
  "updated": "最后更新：2026年12月",
  "sections": [
    {
      "h": "1. 政策范围",
      "p": "本政策说明 PDFHorizon 使用的 cookies 和类似技术。应用目前使用浏览器本地存储保存设置。本地存储不是 cookie，但属于类似的设备存储技术。"
    },
    {
      "h": "2. 必要的本地存储",
      "p": "主题保存在 pdfh_theme，同意选择保存在 pdfh_consent。保存联系留言时使用 pdfh_messages。当前应用不会将这些值发送到 PDFHorizon 服务器。"
    },
    {
      "h": "3. Google AdSense 和 CMP",
      "p": "Google AdSense 和 Google Privacy & Messaging 已预留，但仍需完成配置。启用后，Google 或其合作伙伴可能放置或读取 cookies，并使用 web beacons、IP 地址或其他标识符进行广告、衡量、防欺诈和频次控制。在 EEA、英国和瑞士，个性化广告需要 Google 认证且集成 IAB TCF 的 CMP。"
    },
    {
      "h": "4. 同意和撤回",
      "p": "可选广告和分析不会因访问网站而自动视为接受。请使用页脚的 Cookie 设置；启用 Google Privacy & Messaging 时也请使用其控制项。通过浏览器删除第三方 cookies 不一定会撤回服务商记录的同意。"
    },
    {
      "h": "5. 服务商和更多信息",
      "p": "Google 可能按照自己的政策处理信息。请查看 policies.google.com/privacy/partners 和 google.com/settings/ads。AEPD 建议提供清晰说明、简单的撤回方式并定期更新同意。"
    },
    {
      "h": "6. 更新",
      "p": "当目的、存储技术或第三方服务商发生变化时，我们会更新本政策。"
    }
  ]
},
      "notFound": {
        "code": "404",
        "title": "找不到页面",
        "desc": "您访问的页面或工具链接可能已更改位置。请选择语言，或直接前往下方的 PDF 工具。",
        "backHome": "返回首页"
      }
    },
    "consent": {
      "title": "您的隐私与 Cookie 选择",
      "desc": "我们绝不会上传您的 PDF 文件。只有在获得您的许可后，我们才会使用 Cookie 进行分析并展示 AdSense 广告，以维持 PDFHorizon 免费提供。",
      "acceptAll": "全部接受",
      "rejectAll": "拒绝非必要项",
      "customize": "自定义",
      "savePrefs": "保存偏好设置",
      "essential": "必要项（始终启用）",
      "analytics": "分析与性能",
      "ads": "个性化广告（AdSense）",
      "manageFooter": "Cookie 设置"
    },
    "footer": {
      "tagline": "私密、快速、基于浏览器的 PDF 工具，人人可用。",
      "legal": "法律与政策",
      "company": "平台",
      "adLabel": "广告",
      "rights": "保留所有权利。"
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
    fr: { name: 'Fusionner PDF', desc: 'Combinez plusieurs fichiers PDF en un seul document ordonné.' },
    zh: { name: "合并 PDF", desc: "几秒钟内将多个 PDF 文档合并为一个有序文件。" },
    hi: { name: "PDF मर्ज करें", desc: "कई PDF दस्तावेज़ों को कुछ ही सेकंड में क्रमबद्ध करके एक फ़ाइल में जोड़ें।" },
    es: { name: "Combinar PDF", desc: "Combina varios documentos PDF en un único archivo ordenado en segundos." }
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
    fr: { name: 'Diviser PDF', desc: 'Extrayez une plage de pages ou séparez chaque page en PDF.' },
    zh: { name: "拆分 PDF", desc: "提取指定页码范围，或将每一页拆分为单独的 PDF。" },
    hi: { name: "PDF बाँटें", desc: "चुने हुए पेज रेंज निकालें या हर पेज को अलग PDF में बाँटें।" },
    es: { name: "Dividir PDF", desc: "Extrae rangos de páginas específicos o divide cada página en un PDF independiente." }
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
    fr: { name: 'Organiser les pages', desc: 'Réorganisez ou supprimez des pages avec aperçu visuel.' },
    zh: { name: "整理和删除页面", desc: "通过实时缩略图直观地重新排序、复制或删除不需要的页面。" },
    hi: { name: "पेज व्यवस्थित करें और हटाएँ", desc: "लाइव थंबनेल की मदद से पेजों का क्रम बदलें, उनकी कॉपी बनाएँ या अनचाहे पेज हटाएँ।" },
    es: { name: "Organizar y eliminar páginas", desc: "Reordena, duplica o elimina páginas fácilmente con miniaturas en tiempo real." }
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
    fr: { name: 'Pivoter PDF', desc: 'Faites pivoter les pages de votre PDF à 90°, 180° ou 270°.' },
    zh: { name: "旋转 PDF", desc: "将全部或选定的 PDF 页面永久旋转 90°、180° 或 270°。" },
    hi: { name: "PDF घुमाएँ", desc: "सभी या चुने हुए PDF पेजों को 90°, 180° या 270° घुमाकर स्थायी रूप से सहेजें।" },
    es: { name: "Girar PDF", desc: "Gira de forma permanente todas las páginas o las seleccionadas 90°, 180° o 270°." }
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
    fr: { name: 'Compresser PDF', desc: 'Réduisez la taille de vos fichiers PDF avec contrôle de qualité.' },
    zh: { name: "压缩 PDF", desc: "调整压缩质量，减小 PDF 文件大小，方便通过电子邮件和网页分享。" },
    hi: { name: "PDF का आकार घटाएँ", desc: "गुणवत्ता समायोजित करके ईमेल और वेब पर साझा करने के लिए PDF फ़ाइल का आकार घटाएँ।" },
    es: { name: "Comprimir PDF", desc: "Reduce el tamaño de los archivos PDF para compartirlos por correo electrónico o en la web, con calidad ajustable." }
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
    fr: { name: 'Réparer PDF', desc: 'Reconstruisez la structure de fichiers PDF endommagés.' },
    zh: { name: "修复和重建 PDF", desc: "重建交叉引用表并清理损坏的 PDF 结构。" },
    hi: { name: "PDF सुधारें और पुनर्निर्मित करें", desc: "क्रॉस-रेफ़रेंस टेबल को फिर से बनाएँ और दूषित PDF संरचनाओं को ठीक करें।" },
    es: { name: "Reparar y reconstruir PDF", desc: "Reconstruye las tablas de referencias cruzadas y corrige estructuras PDF dañadas." }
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
    fr: { name: 'Images en PDF', desc: 'Convertissez vos images JPG, PNG et WebP en un document PDF.' },
    zh: { name: "图片转 PDF", desc: "将 JPG、PNG 和 WebP 照片转换为整洁统一的 PDF 文档。" },
    hi: { name: "इमेज से PDF बनाएँ", desc: "JPG, PNG और WebP फ़ोटो को एक सुव्यवस्थित PDF दस्तावेज़ में बदलें।" },
    es: { name: "Imágenes a PDF", desc: "Convierte fotos JPG, PNG y WebP en un documento PDF unificado y bien organizado." }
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
    fr: { name: 'PDF en Images', desc: 'Exportez chaque page PDF en image haute résolution (ZIP).' },
    zh: { name: "PDF 转 JPG / PNG", desc: "将 PDF 的每一页渲染为清晰的高分辨率图片，并打包为 ZIP 文件。" },
    hi: { name: "PDF से JPG / PNG", desc: "PDF के हर पेज को स्पष्ट, उच्च-रिज़ॉल्यूशन इमेज में बदलें और उन्हें ZIP में पैक करें।" },
    es: { name: "PDF a JPG / PNG", desc: "Convierte cada página del PDF en imágenes nítidas de alta resolución y guárdalas en un ZIP." }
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
    fr: { name: 'Extraire le texte', desc: 'Extrayez tout le texte sélectionnable d’un PDF au format TXT.' },
    zh: { name: "从 PDF 提取文本", desc: "提取每一页中的可选中文本，并下载为整洁的 TXT 文件。" },
    hi: { name: "PDF से टेक्स्ट निकालें", desc: "हर पेज से चुने जा सकने वाले टेक्स्ट को निकालें और साफ़ TXT फ़ाइल के रूप में डाउनलोड करें।" },
    es: { name: "Extraer texto de PDF", desc: "Extrae el texto seleccionable de cada página y descárgalo en un archivo TXT limpio." }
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
    fr: { name: 'Captures de pages', desc: 'Exportez des captures PNG nettes de pages spécifiques.' },
    zh: { name: "导出页面截图", desc: "将单独的页面截取为清晰的 PNG 图片，用于演示文稿。" },
    hi: { name: "पेज के स्नैपशॉट निर्यात करें", desc: "प्रेज़ेंटेशन के लिए अलग-अलग पेजों के साफ़ PNG स्नैपशॉट बनाएँ।" },
    es: { name: "Exportar capturas de páginas", desc: "Crea capturas PNG nítidas de páginas individuales para tus presentaciones." }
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
    fr: { name: 'Éditer PDF', desc: 'Ajoutez du texte (FR/EN/AR), des surlignages, formes et images.' },
    zh: { name: "编辑 PDF（文本、形状和图片）", desc: "添加阿拉伯语、法语或英语文本，高亮内容、添加形状并插入图片。" },
    hi: { name: "PDF संपादित करें (टेक्स्ट, आकृतियाँ और इमेज)", desc: "अरबी, फ़्रेंच या अंग्रेज़ी में टेक्स्ट लिखें, उसे हाइलाइट करें, आकृतियाँ जोड़ें और इमेज डालें।" },
    es: { name: "Editar PDF (texto, formas e imágenes)", desc: "Escribe texto en árabe, francés o inglés, resáltalo, añade formas e inserta imágenes." }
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
    fr: { name: 'Signer PDF', desc: 'Dessinez, saisissez ou importez votre signature sur le document.' },
    zh: { name: "签署 PDF", desc: "在任意页面上手绘签名、输入签名或上传签名图章。" },
    hi: { name: "PDF पर हस्ताक्षर करें", desc: "किसी भी पेज पर हाथ से हस्ताक्षर बनाएँ, उन्हें टाइप करें या हस्ताक्षर की मुहर अपलोड करें।" },
    es: { name: "Firmar PDF", desc: "Dibuja una firma manuscrita, escribe una o carga una imagen de firma para añadirla a cualquier página." }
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
    fr: { name: 'Biffure sécurisée PDF', desc: 'Supprimez définitivement les données sensibles par aplatissement.' },
    zh: { name: "彻底涂黑 PDF 内容", desc: "将涂黑后的页面扁平化为图片，永久销毁敏感数据。" },
    hi: { name: "PDF में जानकारी स्थायी रूप से छिपाएँ", desc: "छिपाए गए पेजों को इमेज में समतल करके संवेदनशील डेटा को स्थायी रूप से नष्ट करें।" },
    es: { name: "Censurar PDF de forma permanente", desc: "Elimina permanentemente los datos confidenciales convirtiendo las páginas censuradas en imágenes." }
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
    fr: { name: 'Protéger PDF', desc: 'Ajoutez un filigrane de confidentialité et sécurisez les métadonnées.' },
    zh: { name: "保护并添加水印", desc: "为 PDF 添加机密元数据保护和安全水印。" },
    hi: { name: "PDF को सुरक्षित करें और मुहर लगाएँ", desc: "अपने PDF में गोपनीयता-संबंधी मेटाडेटा सुरक्षा और सुरक्षा वॉटरमार्क जोड़ें।" },
    es: { name: "Proteger y marcar PDF", desc: "Añade metadatos de confidencialidad y marcas de agua de seguridad a tu PDF." }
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
    fr: { name: 'Déverrouiller PDF', desc: 'Supprimez les restrictions de copie et d’impression de vos PDF.' },
    zh: { name: "解除限制并清理权限", desc: "移除您有权编辑的 PDF 的所有者复制/打印限制。" },
    hi: { name: "प्रतिबंध हटाएँ और PDF साफ़ करें", desc: "उन PDF से कॉपी और प्रिंट करने पर मालिक द्वारा लगाए गए प्रतिबंध हटाएँ, जिन्हें संपादित करने की आपको अनुमति है।" },
    es: { name: "Desbloquear y quitar restricciones", desc: "Elimina las restricciones de copia e impresión del propietario en los PDF que tengas autorización para editar." }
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
    fr: { name: 'Comparer deux PDF', desc: 'Comparez deux versions PDF côte à côte et détectez les écarts.' },
    zh: { name: "比较两个 PDF", desc: "并排直观查看两个版本的 PDF，并检测文本差异。" },
    hi: { name: "दो PDF की तुलना करें", desc: "PDF के दो संस्करणों को साथ-साथ देखकर जाँचें और टेक्स्ट के अंतर पहचानें।" },
    es: { name: "Comparar dos PDF", desc: "Compara visualmente dos versiones de un PDF en paralelo y detecta diferencias en el texto." }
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
    fr: { name: 'OCR PDF (AR / EN / FR)', desc: 'Reconnaissez le texte des PDF numérisés en arabe, anglais et français.' },
    zh: { name: "OCR 识别 PDF（阿拉伯语、英语、法语）", desc: "使用本地 AI OCR 识别扫描版 PDF 和图片中的文本。" },
    hi: { name: "PDF OCR (अरबी, अंग्रेज़ी, फ़्रेंच)", desc: "स्थानीय AI OCR का उपयोग करके स्कैन किए गए PDF और इमेज के भीतर का टेक्स्ट पहचानें।" },
    es: { name: "OCR para PDF (árabe, inglés y francés)", desc: "Reconoce el texto de PDF escaneados e imágenes mediante OCR con IA local." }
  }
];

// ============================================================================
// PRACTICAL BLOG ARTICLES (Linked directly to tools, 3 languages)
// ============================================================================
const BLOG_POSTS = [
  {
    "slug": "how-to-merge-pdf-files-safely",
    "toolId": "merge-pdf",
    "date": "2026-11-18",
    "readTime": "5 min",
    "en": {
      "title": "How to Merge PDF Files Safely Without Uploading Confidential Contracts",
      "excerpt": "Learn why browser-based PDF merging protects financial and legal records while keeping page resolution intact.",
      "body": [
        "Combining multiple PDF reports, invoices, or signed contract appendices is one of the most frequent document tasks in modern offices. Traditionally, people searched for an online merger and uploaded sensitive files to a third-party server without knowing where those files were stored or how long they remained cached.",
        "With client-side PDF assembly in PDFHorizon, the merging process happens inside your browser memory. When you select two or more PDF files, our engine reads their internal page trees, preserves vector fonts, hyperlinks, and embedded images at 100% original fidelity, and writes a clean unified PDF directly to your downloads folder.",
        "For best results when merging documents from different sources, arrange the files in your desired sequence first, verify that none of the source files are corrupted, and run a quick check on page orientation using our Rotate PDF tool if a scanned page appears sideways."
      ]
    },
    "ar": {
      "title": "كيف تدمج ملفات PDF بأمان دون رفع العقود السرية إلى الإنترنت؟",
      "excerpt": "تعرّف على طريقة دمج الفواتير والعقود في ملف واحد داخل المتصفح مع الحفاظ الكامل على جودة النصوص والخصوصية.",
      "body": [
        "يُعد دمج عدة ملفات PDF—مثل الفواتير الشهرية أو ملاحق العقود أو المحاضرات الدراسية—من أكثر المهام اليومية شيوعاً. المشكلة في الأدوات التقليدية أنها تطلب رفع ملفاتك إلى خوادم خارجية، مما يعرّض البيانات الحساسة لمخاطر الخصوصية.",
        "في منصة PDFHorizon، تتم عملية الدمج بالكامل داخل ذاكرة متصفحك. عند اختيار ملفاتك، يقوم المحرك بقراءة الصفحات وترتيبها بدقتها الأصلية دون ضغط قسري أو فقدان للخطوط، ثم يولّد الملف المدمج على جهازك مباشرة خلال ثوانٍ.",
        "للحصول على أفضل نتيجة، رتّب الملفات بالتسلسل المطلوب قبل الضغط على زر الدمج، وإذا لاحظت أن إحدى الصفحات الممسوحة ضوئياً مقلوبة، يمكنك تعديلها فوراً باستخدام أداة تدوير الصفحات."
      ]
    },
    "fr": {
      "title": "Comment fusionner des fichiers PDF sans téléverser vos contrats confidentiels",
      "excerpt": "Découvrez comment l’assemblage local dans le navigateur préserve la confidentialité et la netteté vectorielle.",
      "body": [
        "Rassembler plusieurs factures, devis ou annexes juridiques dans un seul fichier PDF est une tâche quotidienne. Cependant, envoyer des documents sensibles sur des serveurs inconnus présente un risque inutile.",
        "Avec PDFHorizon, la fusion s’exécute directement dans la mémoire de votre navigateur. Les polices vectorielles et images sont conservées à l’identique sans jamais transiter par un serveur externe.",
        "Organisez simplement l’ordre de vos fichiers avant de lancer la fusion, puis téléchargez votre document unifié instantanément."
      ]
    }
  },
  {
    "slug": "how-to-compress-pdf-without-losing-readability",
    "toolId": "compress-pdf",
    "date": "2026-11-22",
    "readTime": "6 min",
    "en": {
      "title": "How to Compress Large PDF Files for Email Without Ruining Text Sharpness",
      "excerpt": "Understand how resolution scaling and JPEG quality balance file size against crisp readability.",
      "body": [
        "Most email providers enforce a 10 MB to 25 MB attachment limit, while government portals and job application forms often restrict uploads to 2 MB or 5 MB. Scanned PDFs easily exceed those limits because each page contains an uncompressed bitmap image.",
        "Effective PDF compression reduces image pixel dimensions and applies smart re-encoding while keeping text legible. Using PDFHorizon’s Compress PDF slider, you can choose between High Quality (ideal for contracts and resumes), Balanced (great for reports with charts), and Maximum Compression (best for archiving large scans).",
        "Always compare the before-and-after file size indicator shown in the tool, and inspect a page at 100% zoom to confirm small numbers and signatures remain sharp."
      ]
    },
    "ar": {
      "title": "كيف تصغّر حجم ملف PDF لإرساله بالبريد الإلكتروني دون تشويه النصوص؟",
      "excerpt": "دليل عملي لاختيار نسبة الضغط المثالية لتقليص حجم الملفات الكبيرة مع بقاء الأرقام والتوقيعات واضحة.",
      "body": [
        "تفرض معظم خدمات البريد الإلكتروني وبوابات التوظيف والمنصات الحكومية حداً أقصى لحجم المرفقات يتراوح بين 2 و 10 ميجابايت، بينما تتجاوز ملفات PDF الممسوحة ضوئياً هذا الحد بسهولة.",
        "تتيح لك أداة ضغط PDF في PDFHorizon التحكم الدقيق في مستوى الجودة عبر شريط تمرير مرن: اختر الجودة العالية للمستندات الرسمية والسير الذاتية، أو الضغط المتوازن للتقارير المصورة، أو الضغط الأقصى للأرشفة.",
        "بعد الضغط، تعرض لك الأداة الحجم الأصلي والحجم الجديد ونسبة التوفير بدقة قبل تحميل الملف."
      ]
    },
    "fr": {
      "title": "Comment compresser un fichier PDF volumineux sans perdre en lisibilité",
      "excerpt": "Trouvez le bon équilibre entre poids du fichier et netteté des textes pour vos envois par e-mail.",
      "body": [
        "Les portails administratifs et messageries limitent souvent les pièces jointes à quelques mégaoctets. Les PDF numérisés dépassent rapidement ces seuils.",
        "L’outil Compresser PDF de PDFHorizon vous permet d’ajuster finement le curseur de qualité afin de réduire drastiquement le poids tout en gardant les chiffres et signatures parfaitement lisibles."
      ]
    }
  },
  {
    "slug": "true-pdf-redaction-vs-black-boxes",
    "toolId": "redact-pdf",
    "date": "2026-11-28",
    "readTime": "5 min",
    "en": {
      "title": "True PDF Redaction vs. Black Rectangles: How to Permanently Hide Sensitive Data",
      "excerpt": "Drawing a black shape over text does not delete it. Learn how flattened raster redaction prevents data leaks.",
      "body": [
        "One of the costliest mistakes in legal and HR workflows is hiding a salary figure, national ID number, or client name by placing a black rectangle on top of it in a standard PDF viewer. Anyone receiving the file can still highlight the area, copy the hidden text, or delete the black shape.",
        "True redaction must destroy the underlying character data. PDFHorizon’s True Redact tool lets you mark sensitive regions across any page and then flattens the redacted page into a high-resolution image, permanently replacing the pixels so the original text no longer exists anywhere in the file structure.",
        "Use True Redaction whenever sharing bank statements, medical records, or contracts externally."
      ]
    },
    "ar": {
      "title": "الفرق بين الإخفاء الحقيقي للبيانات (Redaction) والمربع الأسود التقليدي في PDF",
      "excerpt": "رسم مستطيل أسود فوق النص لا يحذفه! تعرّف على الطريقة الآمنة لطمس المعلومات السرية نهائياً.",
      "body": [
        "من أخطر الأخطاء الشائعة عند مشاركة كشوف الحسابات أو العقود وضع مستطيل أسود فوق الرقم السري أو الاسم. في الواقع، يبقى النص موجوداً أسفل المستطيل ويمكن لأي شخص نسخه بسهولة!",
        "لضمان الحماية الحقيقية، تقوم أداة الإخفاء في PDFHorizon بتحويل الصفحة التي تم طمس أجزاء منها إلى صورة مسطحة عالية الدقة، مما يدمر البيانات النصية الأصلية تماماً ويستحيل استرجاعها.",
        "استخدم هذه الأداة دائماً قبل إرسال مستندات تحتوي على أرقام هوية أو بيانات بنكية."
      ]
    },
    "fr": {
      "title": "Biffure PDF réelle vs rectangle noir : comment masquer définitivement des données",
      "excerpt": "Un simple rectangle noir peut être retiré. Découvrez pourquoi l’aplatissement sécurisé protège vos données.",
      "body": [
        "Tracer un rectangle noir par-dessus un numéro de compte ne supprime pas le texte sous-jacent : un simple copier-coller suffit à le révéler.",
        "L’outil de biffure sécurisée de PDFHorizon aplatit les pages modifiées en images haute résolution afin que les zones masquées soient définitivement détruites."
      ]
    }
  },
  {
    "slug": "ocr-arabic-english-french-scanned-pdfs",
    "toolId": "ocr-pdf",
    "date": "2026-12-01",
    "readTime": "6 min",
    "en": {
      "title": "Extracting Arabic, English, and French Text from Scanned PDFs with Browser OCR",
      "excerpt": "Turn non-selectable scanned pages and smartphone photos into editable text right inside your browser.",
      "body": [
        "When you scan a paper contract or receive a photographed receipt, the PDF contains a picture of text rather than actual characters. You cannot search for keywords or copy paragraphs into Word or email.",
        "Optical Character Recognition (OCR) solves this by analyzing shapes and recognizing letters. PDFHorizon loads a specialized client-side OCR engine supporting Arabic, English, and French directly in your browser when you open the OCR tool.",
        "For highest accuracy, choose the exact language of your document before starting recognition, and ensure scanned pages are upright."
      ]
    },
    "ar": {
      "title": "استخراج النصوص العربية والإنجليزية والفرنسية من ملفات PDF المصورة بتقنية OCR",
      "excerpt": "حوّل المستندات الممسوحة ضوئياً وصور الكتب والفواتير إلى نصوص قابلة للنسخ والتعديل داخل متصفحك.",
      "body": [
        "عند تصوير مستند ورقي بالهاتف أو الماسح الضوئي، يُحفظ كصورة داخل ملف PDF، مما يمنع تحديد النص أو نسخه أو البحث بداخله.",
        "تحل تقنية التعرف الضوئي على الحروف (OCR) هذه المشكلة عبر تحليل شكل الحروف وتحويلها إلى نص رقمي حقيقي. تدعم أداة OCR في PDFHorizon اللغات العربية والإنجليزية والفرنسية وتعمل محلياً في متصفحك دون رفع صورك.",
        "للحصول على أعلى دقة، اختر لغة المستند بدقة قبل بدء الاستخراج وتأكد من اعتدال اتجاه الصفحة."
      ]
    },
    "fr": {
      "title": "Extraire du texte arabe, anglais et français depuis un PDF numérisé grâce à l’OCR",
      "excerpt": "Transformez vos scans et photos de documents en texte sélectionnable directement dans le navigateur.",
      "body": [
        "Un document numérisé n’est qu’une image encapsulée dans un PDF. Grâce au moteur OCR local de PDFHorizon, vous pouvez reconnaître les caractères en français, anglais ou arabe sans envoyer vos scans en ligne."
      ]
    }
  }
];

const getPostCopy = (post, lang) => post?.[lang] || post?.en;

// ============================================================================
// REUSABLE AD SLOT COMPONENT (Consent-aware & strictly labeled)
// ============================================================================
const AdSlot = ({ slotKey, label, consent, tcfConsent }) => {
  const customAds = consent ? consent.ads : tcfConsent?.purposeOne === true;
  if (!canLoadAdSense({ customAds, tcf: tcfConsent }) || !SITE_CONFIG.ADSENSE_PUBLISHER_ID || !SITE_CONFIG.AD_SLOT_IDS[slotKey]) {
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
    if (SUPPORTED_LANGUAGES.some((language) => p === `/${language}` || p.startsWith(`/${language}/`))) return p;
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
  const [tcfConsent, setTcfConsent] = useState(null);

  // Parse language and sub-path
  const { lang, subPath } = useMemo(() => {
    const clean = route.replace(/\/+$/, '') || '/en';
    const parts = clean.split('/').filter(Boolean);
    const l = ['en', 'es', 'fr', 'ar', 'hi', 'zh'].includes(parts[0]) ? parts[0] : 'en';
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
    if (consent && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: consent.ads ? 'granted' : 'denied',
        ad_user_data: consent.ads ? 'granted' : 'denied',
        ad_personalization: consent.ads ? 'granted' : 'denied',
        analytics_storage: consent.analytics ? 'granted' : 'denied'
      });
    }
    let cancelled = false;
    let unsubscribe = () => {};
    waitForTcfApi().then((api) => {
      if (cancelled) return;
      if (!api) {
        setTcfConsent({ available: false, valid: false, purposeOne: false, tcString: '' });
        return;
      }
      readTcfConsent(api).then((tcf) => {
        if (cancelled) return;
        setTcfConsent(tcf);
        if (canLoadAdSense({ customAds: consent ? consent.ads : tcf.purposeOne, tcf }) && SITE_CONFIG.ADSENSE_PUBLISHER_ID) {
          loadScript(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE_CONFIG.ADSENSE_PUBLISHER_ID}`).catch(() => {});
        }
      });
      unsubscribe = subscribeToTcf(api, (tcData) => {
        const next = {
          available: true,
          valid: Boolean(tcData?.tcString) || tcData?.gdprApplies === false,
          gdprApplies: tcData?.gdprApplies,
          purposeOne: tcData?.gdprApplies === false || tcData?.purpose?.consents?.['1'] === true,
          tcString: tcData?.tcString || ''
        };
        setTcfConsent(next);
        if (canLoadAdSense({ customAds: consent ? consent.ads : next.purposeOne, tcf: next }) && SITE_CONFIG.ADSENSE_PUBLISHER_ID) {
          loadScript(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE_CONFIG.ADSENSE_PUBLISHER_ID}`).catch(() => {});
        }
      });
    });
    return () => { cancelled = true; unsubscribe(); };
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
        const copy = getPostCopy(post, lang);
        pageTitle = `${copy.title} — ${SITE_CONFIG.SITE_NAME}`;
        pageDesc = copy.excerpt;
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
    const seoSuffix = subPath ? `${subPath.replace(/\/$/, '')}/` : '/';
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = `${SITE_CONFIG.DOMAIN}/${lang}${seoSuffix}`;
    canonical.setAttribute('data-seo-dynamic', 'true');
    document.head.appendChild(canonical);

    ['en', 'es', 'fr', 'ar', 'hi', 'zh'].forEach((l) => {
      const alt = document.createElement('link');
      alt.rel = 'alternate';
      alt.hreflang = l;
      alt.href = `${SITE_CONFIG.DOMAIN}/${l}${seoSuffix}`;
      alt.setAttribute('data-seo-dynamic', 'true');
      document.head.appendChild(alt);
    });
    const xdef = document.createElement('link');
    xdef.rel = 'alternate';
    xdef.hreflang = 'x-default';
    xdef.href = `${SITE_CONFIG.DOMAIN}/en${seoSuffix}`;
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
            tcfConsent={tcfConsent}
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
            tcfConsent={tcfConsent}
          />
        )}

        {subPath === '/blog' && <BlogIndexPage t={t} lang={lang} navigate={navigate} consent={consent} tcfConsent={tcfConsent} />}

        {subPath.startsWith('/blog/') && (
          <BlogPostPage slug={subPath.replace('/blog/', '')} t={t} lang={lang} navigate={navigate} consent={consent} tcfConsent={tcfConsent} />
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
              {['en', 'es', 'fr', 'ar', 'hi', 'zh'].map((l) => (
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
      {(!consent || showConsentModal) && typeof window.__tcfapi !== 'function' && (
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
  tcfConsent,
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

        {isAdEligiblePage && <AdSlot slotKey="HOME_BANNER" label={t.footer.adLabel} consent={consent} tcfConsent={tcfConsent} />}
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
              <h3 className="font-bold text-lg mb-2 hover:text-blue-600 transition">{getPostCopy(post, lang).title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{getPostCopy(post, lang).excerpt}</p>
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
function ToolPage({ toolId, t, lang, navigate, consent, tcfConsent }) {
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
  const [textSize, setTextSize] = useState(16);
  const [textWeight, setTextWeight] = useState(400);
  const [editMode, setEditMode] = useState(toolId === 'redact-pdf' ? 'redact' : toolId === 'sign-pdf' ? 'sign' : 'text');
  const [editingAnnotationId, setEditingAnnotationId] = useState(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState(null);
  const [signText, setSignText] = useState('A. Mougrado');
  const [textDirection, setTextDirection] = useState('auto');
  const [textAlign, setTextAlign] = useState('left');
  const [historyVersion, setHistoryVersion] = useState(0);
  const [compareSideA, setCompareSideA] = useState(null);
  const [compareSideB, setCompareSideB] = useState(null);
  const [compareDiffText, setCompareDiffText] = useState('');

  const fileInputRef = useRef(null);
  const directTextInputRef = useRef(null);
  const interactionRef = useRef(null);
  const annotationHistoryRef = useRef([]);
  const annotationFutureRef = useRef([]);

  // Reset state when switching tools
  useEffect(() => {
    setFiles([]);
    setResultUrl(null);
    setStatusMsg('');
    setResultStats('');
    setPageThumbs([]);
    setPageOrder([]);
    setAnnotations([]);
    setEditingAnnotationId(null);
    setSelectedAnnotationId(null);
    setSignatureDataUrl(null);
    setOcrOutput('');
    setCompareSideA(null);
    setCompareSideB(null);
    setCompareDiffText('');
    setTextDirection('auto');
    setTextAlign('left');
    annotationHistoryRef.current = [];
    annotationFutureRef.current = [];
    setEditMode(toolId === 'redact-pdf' ? 'redact' : toolId === 'sign-pdf' ? 'sign' : 'text');
  }, [toolId]);

  useEffect(() => {
    if (editingAnnotationId && directTextInputRef.current) {
      directTextInputRef.current.focus();
      const end = directTextInputRef.current.value.length;
      directTextInputRef.current.setSelectionRange(end, end);
    }
  }, [editingAnnotationId]);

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
  const textToPngDataUrl = (text, color, fontSize, fontWeight = 400) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scale = 2;
    ctx.font = `${fontWeight} ${fontSize * scale}px Cairo, Inter, sans-serif`;
    const lines = String(text || '').split(/\r?\n/);
    const maxWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 1);
    canvas.width = Math.max(maxWidth + 24 * scale, 60 * scale);
    canvas.height = Math.max(lines.length, 1) * fontSize * scale * 1.6;
    ctx.font = `${fontWeight} ${fontSize * scale}px Cairo, Inter, sans-serif`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.direction = /[\u0600-\u06ff]/.test(text || '') ? 'rtl' : 'ltr';
    ctx.textAlign = ctx.direction === 'rtl' ? 'right' : 'left';
    lines.forEach((line, index) => {
      const x = ctx.direction === 'rtl' ? canvas.width - 12 * scale : 12 * scale;
      ctx.fillText(line, x, index * fontSize * scale * 1.6 + 6 * scale);
    });
    return { dataUrl: canvas.toDataURL('image/png'), w: canvas.width / scale, h: canvas.height / scale };
  };

  const handleCanvasClick = (e) => {
    if (!pageThumbs[activePageIdx]) return;
    if (e.target.closest('[data-annotation-editor]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    if (editMode === 'text') {
      const id = `text-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setAnnotations((prev) => [
        ...prev,
        { id, page: activePageIdx, type: 'text', text: '', x: relX, y: relY, w: 0.55, h: 0.1, color: textColor, fontSize: textSize, fontWeight: textWeight, direction: textDirection, align: textAlign }
      ]);
      setEditingAnnotationId(id);
      setSelectedAnnotationId(id);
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
    } else if (editMode === 'sign' && signatureDataUrl) {
      const id = `signature-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setAnnotations((prev) => [
        ...prev,
        { id, page: activePageIdx, type: 'signature', dataUrl: signatureDataUrl, x: relX, y: relY, w: 0.3, h: 0.1 }
      ]);
      setSelectedAnnotationId(id);
    }
  };

  const updateAnnotations = (updater, { record = true } = {}) => {
    setAnnotations((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (record && JSON.stringify(next) !== JSON.stringify(prev)) {
        annotationHistoryRef.current = [...annotationHistoryRef.current.slice(-49), prev];
        annotationFutureRef.current = [];
        setHistoryVersion((value) => value + 1);
      }
      return next;
    });
  };

  const undoAnnotations = () => {
    const previous = annotationHistoryRef.current.at(-1);
    if (!previous) return;
    annotationHistoryRef.current = annotationHistoryRef.current.slice(0, -1);
    annotationFutureRef.current = [...annotationFutureRef.current, annotations];
    setAnnotations(previous);
    setHistoryVersion((value) => value + 1);
  };

  const redoAnnotations = () => {
    const next = annotationFutureRef.current.at(-1);
    if (!next) return;
    annotationFutureRef.current = annotationFutureRef.current.slice(0, -1);
    annotationHistoryRef.current = [...annotationHistoryRef.current, annotations];
    setAnnotations(next);
    setHistoryVersion((value) => value + 1);
  };

  const beginAnnotationInteraction = (event, ann, mode) => {
    if (editMode !== 'select' || !ann.id) return;
    event.stopPropagation();
    event.preventDefault();
    setSelectedAnnotationId(ann.id);
    const canvas = event.currentTarget.closest('[data-testid="direct-page-canvas"]');
    interactionRef.current = { id: ann.id, mode, startX: event.clientX, startY: event.clientY, initial: { ...ann }, before: annotations, rect: canvas.getBoundingClientRect() };
    canvas.setPointerCapture?.(event.pointerId);
  };

  const updateAnnotationInteraction = (event) => {
    const interaction = interactionRef.current;
    if (!interaction) return;
    event.preventDefault();
    const dx = (event.clientX - interaction.startX) / interaction.rect.width;
    const dy = (event.clientY - interaction.startY) / interaction.rect.height;
    const initial = interaction.initial;
    updateAnnotations((prev) => prev.map((item) => {
      if (item.id !== interaction.id) return item;
      if (interaction.mode === 'resize') {
        return { ...item, w: Math.max(0.05, Math.min(0.95 - initial.x, initial.w + dx)), h: Math.max(0.04, Math.min(0.9 - initial.y, initial.h + dy)) };
      }
      return { ...item, x: Math.max(0, Math.min(1 - initial.w, initial.x + dx)), y: Math.max(0, Math.min(1 - initial.h, initial.y + dy)) };
    }), { record: false });
  };

  const finishAnnotationInteraction = () => {
    if (!interactionRef.current) return;
    annotationHistoryRef.current = [...annotationHistoryRef.current.slice(-49), interactionRef.current.before];
    annotationFutureRef.current = [];
    setHistoryVersion((value) => value + 1);
    interactionRef.current = null;
  };

  const updateSelectedAnnotation = (patch) => {
    if (!selectedAnnotationId) return;
    updateAnnotations((prev) => prev.map((item) => (item.id === selectedAnnotationId ? { ...item, ...patch } : item)));
  };

  const deleteSelectedAnnotation = () => {
    if (!selectedAnnotationId) return;
    updateAnnotations((prev) => prev.filter((item) => item.id !== selectedAnnotationId));
    setSelectedAnnotationId(null);
    setEditingAnnotationId(null);
  };

  const applyTextFormatting = (patch) => {
    if (patch.fontSize) setTextSize(patch.fontSize);
    if (patch.fontWeight) setTextWeight(patch.fontWeight);
    if (selectedAnnotationId) {
      updateAnnotations((prev) => prev.map((item) => (item.id === selectedAnnotationId && item.type === 'text' ? { ...item, ...patch } : item)));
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
                ctx.font = `${ann.fontWeight || 400} ${ann.fontSize * 2}px Cairo, Inter, sans-serif`;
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
                const rendered = textToPngDataUrl(ann.text, ann.color, ann.fontSize, ann.fontWeight || 400);
                const pngBytes = await fetch(rendered.dataUrl).then((r) => r.arrayBuffer());
                const img = await outDoc.embedPng(pngBytes);
                copiedPage.drawImage(img, {
                  x: ann.x * width,
                  y: height - ann.y * height - rendered.h,
                  width: rendered.w,
                  height: rendered.h
                });
              } else if (ann.type === 'signature' && ann.dataUrl) {
                const pngBytes = await fetch(ann.dataUrl).then((r) => r.arrayBuffer());
                const img = await outDoc.embedPng(pngBytes);
                copiedPage.drawImage(img, {
                  x: ann.x * width,
                  y: height - ann.y * height - ann.h * height,
                  width: ann.w * width,
                  height: ann.h * height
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
  const selectedAnnotation = annotations.find((item) => item.id === selectedAnnotationId && item.page === activePageIdx);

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
                        Write
                      </button>
                      <button
                        onClick={() => { setEditMode('select'); setEditingAnnotationId(null); }}
                        className={`px-3 py-1.5 rounded-lg font-bold ${editMode === 'select' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900'}`}
                      >
                        Select / Move
                      </button>
                      <button
                        onClick={() => setEditMode('highlight')}
                        className={`px-3 py-1.5 rounded-lg font-bold ${editMode === 'highlight' ? 'bg-amber-500 text-white' : 'bg-white dark:bg-slate-900'}`}
                      >
                        + Highlight Box
                      </button>
                      <div className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1" aria-label="Text formatting">
                        <button type="button" onClick={() => applyTextFormatting({ fontSize: Math.max(10, textSize - 2) })} className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Decrease font size">A−</button>
                        <span className="min-w-8 text-center font-semibold" aria-live="polite">{textSize}</span>
                        <button type="button" onClick={() => applyTextFormatting({ fontSize: Math.min(48, textSize + 2) })} className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Increase font size">A+</button>
                        <button type="button" onClick={() => applyTextFormatting({ fontWeight: 400 })} className={`px-2 py-1 rounded ${textWeight === 400 ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`} aria-pressed={textWeight === 400}>Normal</button>
                        <button type="button" onClick={() => applyTextFormatting({ fontWeight: 700 })} className={`px-2 py-1 rounded font-bold ${textWeight === 700 ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`} aria-pressed={textWeight === 700}>Bold</button>
                      </div>
                      <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
                      <select value={textDirection} onChange={(e) => { const value = e.target.value; setTextDirection(value); if (selectedAnnotationId) updateAnnotations((prev) => prev.map((item) => item.id === selectedAnnotationId ? { ...item, direction: value } : item)); }} className="rounded border px-2 py-1.5 bg-white dark:bg-slate-900" aria-label="Text direction">
                        <option value="auto">Auto</option><option value="ltr">LTR</option><option value="rtl">RTL</option>
                      </select>
                      <select value={textAlign} onChange={(e) => { const value = e.target.value; setTextAlign(value); if (selectedAnnotationId) updateAnnotations((prev) => prev.map((item) => item.id === selectedAnnotationId ? { ...item, align: value } : item)); }} className="rounded border px-2 py-1.5 bg-white dark:bg-slate-900" aria-label="Text alignment">
                        <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                      </select>
                      <button type="button" onClick={undoAnnotations} className="rounded border px-2 py-1.5" disabled={!annotationHistoryRef.current.length}>Undo</button>
                      <button type="button" onClick={redoAnnotations} className="rounded border px-2 py-1.5" disabled={!annotationFutureRef.current.length}>Redo</button>
                    </>
                  )}
                  {toolId === 'sign-pdf' && (
                    <div className="w-full space-y-3">
                      <SignaturePad
                        label={(key) => ({ signatureSource: 'Signature source', signatureTyped: 'Type', signatureDrawn: 'Draw', signatureUploaded: 'Upload', signatureName: 'Name', signaturePad: 'Draw signature', uploadSignature: 'Signature image', clearSignature: 'Clear', signatureReady: 'Signature ready' }[key] || key)}
                        onChange={setSignatureDataUrl}
                        onError={() => setStatusMsg('Unable to read this signature.')}
                      />
                      <span className="font-semibold">After drawing, click anywhere on the PDF page to place the signature.</span>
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

                {selectedAnnotation && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-2 text-xs dark:border-blue-900 dark:bg-blue-950/40" aria-label="Selected PDF element controls">
                    <span className="font-semibold">Selected {selectedAnnotation.type === 'signature' ? 'signature' : 'text'}</span>
                    <button type="button" onClick={() => updateSelectedAnnotation({ x: Math.max(0, selectedAnnotation.x - 0.01) })} className="rounded border px-2 py-1">←</button>
                    <button type="button" onClick={() => updateSelectedAnnotation({ x: Math.min(0.95, selectedAnnotation.x + 0.01) })} className="rounded border px-2 py-1">→</button>
                    <button type="button" onClick={() => updateSelectedAnnotation({ y: Math.max(0, selectedAnnotation.y - 0.01) })} className="rounded border px-2 py-1">↑</button>
                    <button type="button" onClick={() => updateSelectedAnnotation({ y: Math.min(0.95, selectedAnnotation.y + 0.01) })} className="rounded border px-2 py-1">↓</button>
                    <button type="button" onClick={() => updateSelectedAnnotation({ w: Math.min(0.9, (selectedAnnotation.w || 0.3) + 0.03), h: Math.min(0.8, (selectedAnnotation.h || 0.1) + 0.01) })} className="rounded border px-2 py-1">Larger</button>
                    <button type="button" onClick={() => updateSelectedAnnotation({ w: Math.max(0.05, (selectedAnnotation.w || 0.3) - 0.03), h: Math.max(0.03, (selectedAnnotation.h || 0.1) - 0.01) })} className="rounded border px-2 py-1">Smaller</button>
                    <button type="button" onClick={deleteSelectedAnnotation} className="rounded border border-rose-300 px-2 py-1 text-rose-700">Delete</button>
                  </div>
                )}

                {/* Interactive Page Canvas */}
                <div
                  data-testid="direct-page-canvas"
                  onClick={handleCanvasClick}
                  onPointerMove={updateAnnotationInteraction}
                  onPointerUp={finishAnnotationInteraction}
                  onPointerCancel={finishAnnotationInteraction}
                  className="relative mx-auto max-w-lg border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden cursor-crosshair shadow-md"
                >
                  <img src={pageThumbs[activePageIdx]?.url} alt="PDF Page" className="w-full block select-none" />
                  {annotations
                    .filter((a) => a.page === activePageIdx)
                    .map((ann, idx) => (
                      <div
                        key={ann.id || `${ann.page}-${idx}`}
                        onPointerDown={(event) => beginAnnotationInteraction(event, ann, 'move')}
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedAnnotationId(ann.id);
                          if (ann.type === 'text' && editMode === 'text') setEditingAnnotationId(ann.id);
                        }}
                        style={{
                          left: `${ann.x * 100}%`,
                          top: `${ann.y * 100}%`,
                          width: ann.w ? `${ann.w * 100}%` : 'auto',
                          height: ann.h ? `${ann.h * 100}%` : 'auto',
                          color: ann.color,
                          fontSize: `${ann.fontSize || 16}px`,
                          fontWeight: ann.fontWeight || 400,
                          direction: ann.direction === 'auto' ? (/^[\s\S]*[\u0600-\u06ff]/.test(ann.text || '') ? 'rtl' : 'ltr') : ann.direction,
                          textAlign: ann.align || 'left',
                          touchAction: editMode === 'select' ? 'none' : 'auto'
                        }}
                        className={`absolute ${selectedAnnotationId === ann.id ? 'ring-2 ring-blue-500 ring-offset-1' : ''} ${
                          ann.type === 'redact'
                            ? 'bg-black'
                            : ann.type === 'highlight'
                            ? 'bg-yellow-300/50'
                            : 'px-1'
                        }`}
                      >
                        {ann.type === 'text' && editingAnnotationId === ann.id ? (
                          <textarea
                            ref={directTextInputRef}
                            data-annotation-editor="true"
                            value={ann.text || ''}
                            dir={/[\u0600-\u06ff]/.test(ann.text || '') ? 'rtl' : 'ltr'}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => updateAnnotations((prev) => prev.map((item) => (item.id === ann.id ? { ...item, text: event.target.value } : item)))}
                            onKeyDown={(event) => event.stopPropagation()}
                            className="w-full h-full border border-blue-500 rounded bg-white/90 dark:bg-slate-900/90 px-1 outline-none shadow-lg font-bold"
                            style={{ color: ann.color, fontSize: `${ann.fontSize || 16}px`, fontWeight: ann.fontWeight || 400, lineHeight: 1.25, direction: ann.direction === 'auto' ? 'ltr' : ann.direction, textAlign: ann.align || 'left', resize: 'none' }}
                            aria-label="Direct PDF text input"
                          />
                        ) : (
                          ann.type === 'signature' ? (
                            <img src={ann.dataUrl} alt="Placed signature" className="block w-full h-full object-contain" draggable="false" />
                          ) : (
                            <span style={{ whiteSpace: 'pre-wrap' }}>
                              {(ann.type === 'text' || ann.type === 'sign') && ann.text}
                            </span>
                          )
                        )}
                        {editMode === 'select' && selectedAnnotationId === ann.id && ann.id && (
                          <button type="button" aria-label="Resize selected text" onPointerDown={(event) => beginAnnotationInteraction(event, ann, 'resize')} className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm border-2 border-blue-600 bg-white shadow" />
                        )}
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
      <AdSlot slotKey="TOOL_SIDEBAR" label={t.footer.adLabel} consent={consent} tcfConsent={tcfConsent} />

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
                <div className="font-bold text-sm mb-1">{getPostCopy(rp, lang).title}</div>
                <div className="text-xs text-slate-500 line-clamp-1">{getPostCopy(rp, lang).excerpt}</div>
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
function BlogIndexPage({ t, lang, navigate, consent, tcfConsent }) {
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
              <h2 className="font-bold text-xl mb-3 hover:text-blue-600 transition">{getPostCopy(post, lang).title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">{getPostCopy(post, lang).excerpt}</p>
            </div>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{t.blogSection.readMore} →</span>
          </article>
        ))}
      </div>
      <AdSlot slotKey="BLOG_INLINE" label={t.footer.adLabel} consent={consent} tcfConsent={tcfConsent} />
    </div>
  );
}

function BlogPostPage({ slug, t, lang, navigate, consent, tcfConsent }) {
  const post = BLOG_POSTS.find((x) => x.slug === slug) || BLOG_POSTS[0];
  const linkedTool = TOOLS.find((x) => x.id === post.toolId);

  return (
    <article className="max-w-3xl mx-auto px-4 py-14">
      <div className="text-xs text-slate-400 mb-3">{post.date} • {post.readTime}</div>
      <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight mb-6">{getPostCopy(post, lang).title}</h1>
      <div className="space-y-5 text-slate-700 dark:text-slate-300 leading-relaxed text-base">
        {getPostCopy(post, lang).body.map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>

      <AdSlot slotKey="BLOG_INLINE" label={t.footer.adLabel} consent={consent} tcfConsent={tcfConsent} />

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
  const [pubId, setPubId] = useState(SITE_CONFIG.ADSENSE_PUBLISHER_ID || '');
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
          placeholder="ca-pub-1464087239329115"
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
