/* Mdluex IPTV site: language (English / Arabic), light / dark, the device chooser and its steps, the copy button,
   and the download cards (always the newest GitHub release). */
(function () {
  var html = document.documentElement, REPO = 'mdluex/mdluex-iptv';

  /* ---------- texts: English is in the page; Arabic here ---------- */
  var AR = {
    'skip': 'انتقل إلى التثبيت', 'nav.install': 'التثبيت', 'nav.new': 'الجديد', 'nav.download': 'التحميل', 'nav.server': 'السيرفر', 'nav.support': 'ادعمنا',
    'lang.other': 'English', 'theme.label': 'الوضع الفاتح / الداكن',
    'hero.t1': 'اشتراك IPTV الخاص بك.', 'hero.t2': 'على الشاشة الكبيرة.',
    'hero.p': 'القنوات المباشرة والأفلام والمسلسلات من الاشتراك الذي لديك بالفعل — ومعها القرآن الكريم بالتلاوة وقنوات يوتيوب المفضلة لديك. مجاني، بدون إعلانات، وبدون تسجيل.',
    'hero.cta': 'اختر جهازك', 'hero.code1': 'Fire TV أو Android TV؟ افتح', 'hero.code2': 'واكتب',
    'hero.cap': 'الشاشة الرئيسية، لقطة شاشة من تلفزيون سامسونج.', 'hero.alt': 'الشاشة الرئيسية لتطبيق Mdluex IPTV على التلفزيون: عنوان مميز، ومتابعة المشاهدة، وصفوف القنوات والأفلام والمسلسلات',
    'honest.t': 'مجرد مشغّل',
    'honest.p': 'تطبيق Mdluex IPTV لا يحتوي على أي قنوات أو أفلام أو مسلسلات، ولا يوفّر أي محتوى مخترق أو مقرصن أو غير قانوني. تسجّل الدخول باشتراك IPTV لديك الحق في مشاهدته. أي إساءة استخدام ليست مسؤولية التطبيق أو صاحبه.',
    'fact.free.t': 'مجاني.', 'fact.free.p': 'بدون إعلانات في التطبيق، ولا شيء تدفعه، ولا خطة مدفوعة. ليس اشتراكًا مدفوعًا، وليس Delux أو Deluxe IPTV.',
    'fact.player.t': 'مجرد مشغّل.', 'fact.player.p': 'لا يوفّر ولا يستضيف ولا يبيع ولا يحتوي على قنوات أو أفلام أو مسلسلات أو قوائم تشغيل. تضيف بيانات الدخول التي أعطاك إياها مزوّدك.',
    'fact.where.t': 'يعمل على', 'fact.where.p': 'Amazon Fire TV وAndroid TV وGoogle TV وسامسونج (2018 وأحدث) وشاشات إل جي webOS (من 2017 حتى أحدث الموديلات، وربما بعض الأقدم) وهواتف وتابلت أندرويد وويندوز 10 و11.',
    'fact.official.t': 'الأماكن الرسمية.', 'fact.official.p': 'هذا الموقع iptv.mdluex.com، والإصدارات على', 'fact.official.p2': 'الكود منشور على GitHub ومرخّص للاستخدام الشخصي.',
    'fact.play.t': 'لا يوجد في Google Play رسميًا.', 'fact.play.p': 'أي تطبيق باسم مشابه على Play، مثل com.iptv.player.stream، ليس هذا المشغّل. على Fire TV وAndroid TV استخدم رقم Downloader وهو 2805086 أو ملف APK من GitHub.',
    'fact.add.t': 'أضف اشتراكك:', 'fact.add.p': 'اختر Add IPTV playlist واكتب اسمًا وعنوان السيرفر واسم المستخدم وكلمة المرور، أو امسح رمز QR لتكتبها (أو تلصق رابط M3U) من موبايلك. يمكنك إضافة أكثر من اشتراك.',
    'more.faq': 'أسئلة وأجوبة', 'more.sl': 'شاشات سامسونج وإل جي', 'more.vs': 'Mdluex IPTV مقابل TiviMate', 'more.alt': 'بديل مجاني لـ TiviMate',
    'install.t': 'اختر شاشتك', 'install.p': 'مرة واحدة فقط؛ والتحديثات تصل وحدها.',
    'new.t': 'الجديد في', 'new.notes': 'ملاحظات الإصدار كاملة على GitHub',
    'new.0.t': 'إضافة قائمة من الهاتف تعمل من جديد.', 'new.0.p': 'مسح الرمز على التلفزيون ثم الضغط على إرسال كان قد توقف عن العمل. حدّث التطبيق على التلفزيون ليعمل كما كان.',
    'new.1.t': 'قوائمك محفوظة على شاشات سامسونج.', 'new.1.p': 'يحتفظ التطبيق بنسخة من قوائمك وإعداداتك على التلفزيون، ويعيدها إذا حُذف التطبيق ثم ثُبّت من جديد.',
    'new.2.t': 'ألوان التجويد والتفسير في القرآن.', 'new.2.p': 'شغّل ألوان التجويد مع دليل الألوان، واقرأ التفسير بجانب الصفحة بثماني لغات. أكثر من ١٨٠ قارئًا، منهم ٢١ بتوقيت كلمة بكلمة، وأسماء السور بخط المصحف.',
    'new.3.t': 'الصور على شاشات سامسونج 2018.', 'new.3.p': 'صور الأفلام والمسلسلات ويوتيوب تظهر الآن على شاشات سامسونج من 2018، بعد أن كانت تظهر الحروف الأولى فقط.',
    'new.4.t': 'يوتيوب بدون إعلانات على الشاشات وبجودة HD.', 'new.4.p': 'سامسونج وإل جي تشغّلان الآن فيديوهات يوتيوب كاملة بدون إعلانات حتى 1080p وبسرعة ثابتة. الجودة من اختيارك، والإعلانات الخلفية للأفلام تستخدم نفس البث الخالي من الإعلانات.',
    'new.5.t': 'طاقم العمل.', 'new.5.p': 'صفحات الأفلام والمسلسلات تعرض الممثلين وصنّاع العمل بصورهم. افتح أحدهم لترى كل أعماله في قائمتك، أو اكتب اسمه في البحث.',
    'new.6.t': 'لا تجمّد بعد الآن.', 'new.6.p': 'التنقل السريع بين القنوات، أو الضغط على رجوع قبل تحميل الفيديو، لم يعد يجمّد التطبيق. والترجيع في الفيلم يتعافى وحده.',
    'inside.t': 'صُنع للكنبة، لا للمتصفّح',
    'f1.t': 'بث مباشر مع ما يُعرض الآن', 'f1.p': 'القنوات حسب الفئة بجانب معاينة مباشرة، والبرنامج الحالي والتالي، والمفضلة، والتنقّل بين القنوات أثناء المشاهدة.', 'f1.alt': 'البث المباشر: قائمة القنوات بجانب معاينة مباشرة مع البرنامج الحالي والتالي',
    'f2.t': 'أفلام ومسلسلات تتذكّرك', 'f2.p': 'بوسترات وقصص وإعلانات، ومتابعة المشاهدة في كل التطبيق، والحلقة التالية جاهزة عند انتهاء الحلقة.', 'f2.alt': 'صفحة فيلم فيها البوستر والقصة والتقييم وزرّا التشغيل والإعلان',
    'f3.t': 'الصوت والترجمة والجودة في قائمة واحدة', 'f3.p': 'أسماء المسارات الحقيقية، وثلاثة خطوط للترجمة بثلاثة أحجام، وجودة تختارها أنت، وبث يعيد الاتصال وحده ويكمل.', 'f3.alt': 'قائمة المشغّل بمسارات الصوت والترجمة والجودة وخيارات الصورة',
    'f4.t': 'القرآن الكريم مع التلاوة', 'f4.p': 'مصحف مجمع الملك فهد صفحة صفحة، مع تظليل الآية والكلمة أثناء قراءة القارئ. لا يحتاج اشتراكًا.', 'f4.alt': 'صفحة من المصحف بخط مجمع الملك فهد مع تظليل الآية التي تُتلى',
    'f5.t': 'ألوان التجويد والتفسير', 'f5.p': 'شغّل ألوان التجويد مع دليل الألوان، واقرأ التفسير بجانب الصفحة بثماني لغات. أكثر من ١٨٠ قارئًا، منهم ٢١ بتوقيت كلمة بكلمة.', 'f5.alt': 'الصفحة نفسها بألوان التجويد، وبجانبها تفسير الآية ودليل ألوان التجويد في إطارين',
    'inside.also': 'وأيضًا: قنوات يوتيوب تضيفها بنفسك، والعربية والإنجليزية في كل مكان، ورقم سري للفئات الخاصة بالكبار، ومؤقّت النوم.',
    'dl.t': 'التحميل', 'dl.loading': 'دائمًا أحدث إصدار، مباشرة من GitHub.',
    'srv.t': 'عندك أفلامك؟ شغّل سيرفرك الخاص.', 'srv.p': 'Mdluex IPTV Server يحوّل الأفلام والمسلسلات على كمبيوترك إلى مكتبة تشاهدها كل شاشة في البيت — مع البوسترات والقصص تلقائيًا.',
    'srv.dl': 'تحميل لويندوز', 'srv.guide': 'دليل الإعداد',
    'srv.1.t': 'يظهر وحده على شبكتك', 'srv.1.p': 'الشاشات تتصل به بدون كتابة عنوان.',
    'srv.2.t': 'يرتّب المجلدات المختلطة', 'srv.2.p': 'الأفلام والحلقات في مجلد واحد يذهب كل منها لمكانه.',
    'srv.3.t': 'يعمل مع المشغّلات الأخرى', 'srv.3.p': 'Xtream Codes API وM3U القياسيان.',
    'srv.4.t': 'جسر لبوابات Stalker', 'srv.4.p': 'لتستخدم سامسونج وإل جي بوابة MAC.',
    'srv.5.t': 'مجاني للاستخدام الشخصي', 'srv.5.p': 'ومعه FFmpeg.',
    'sup.t': 'ليبقى مجانيًا', 'sup.p': 'التطبيق بدون إعلانات ولا يكلّف شيئًا. إن أصبح له مكان على شاشتك، يمكنك المساعدة في استمراره.',
    'sup.scan': 'تشاهد من الشاشة؟ امسح الرمز بكاميرا موبايلك.', 'sup.pat': 'ادعمنا على Patreon', 'sup.pat.s': 'شهريًا، بأي مبلغ', 'sup.ip': 'ادعمنا عبر InstaPay ←'
  };
  var EN_DYN = {
    'install.on': 'Install on {name}', 'show': 'Show steps', 'below': 'Steps below ↓',
    'dl.version': 'Always the newest release, straight from GitHub. Version {v} · released {d}', 'dl.get': 'Download ↓', 'dl.size': '{s} MB',
    'dl.fail': "Couldn't reach GitHub just now.", 'dl.open': 'Open the releases page', 'copied': 'Copied'
  };
  var AR_DYN = {
    'install.on': 'التثبيت على {name}', 'show': 'اعرض الخطوات', 'below': 'الخطوات بالأسفل ↓',
    'dl.version': 'دائمًا أحدث إصدار، مباشرة من GitHub. الإصدار {v} · صدر {d}', 'dl.get': 'تحميل ↓', 'dl.size': '{s} ميجابايت',
    'dl.fail': 'تعذّر الوصول إلى GitHub الآن.', 'dl.open': 'افتح صفحة الإصدارات', 'copied': 'تم النسخ'
  };

  var lang = html.lang === 'ar' ? 'ar' : 'en', originals = {}, origAlt = {}, origAria = {};
  function t(key, vars) {
    var s = (lang === 'ar' ? AR_DYN[key] : EN_DYN[key]) || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function L(o) { return lang === 'ar' && o.ar ? o.ar : o.en; }   // a text in both languages

  /* ---------- devices and their steps ---------- */
  var IMG = 'img/steps/';
  var playlist = { img: 'tv-playlist', en: ['Add your playlist', 'Open Mdluex IPTV and type the server, username and password your IPTV provider gave you — or scan the code to type them on your phone.'],
    ar: ['أضف قائمتك', 'افتح Mdluex IPTV واكتب السيرفر واسم المستخدم وكلمة المرور التي أعطاك إياها مزوّد IPTV — أو امسح الرمز لتكتبها من موبايلك.'],
    alt: 'The Add IPTV playlist window with the server address field focused' };
  var code = { img: 'tv-code', en: ['Type 2805086 and press Go', 'Open Downloader, type the code with the remote and press Go. The newest version downloads by itself.'],
    ar: ['اكتب 2805086 واضغط Go', 'افتح Downloader واكتب الرقم بالريموت واضغط Go. أحدث إصدار يُحمَّل وحده.'], alt: 'Downloader with 2805086 typed and the Go button' };
  var inst = { img: 'tv-install', en: ['Install, then Open', 'Choose Install. When it finishes, choose Open — Mdluex IPTV is now in your apps.'],
    ar: ['ثبّت ثم افتح', 'اختر Install. وعند الانتهاء اختر Open — أصبح Mdluex IPTV ضمن تطبيقاتك.'], alt: 'The Install window for Mdluex IPTV with Install focused' };
  var EASY = '#2f8a55', MID = '#b8790f', HARD = '#b8462f';
  var DEVICES = [
    { id: 'firetv', logo: 'os-amazonfiretv.svg', bar: 28, color: EASY,
      name: { en: 'Amazon Fire TV' }, models: { en: 'Stick, Cube, Fire TV smart TVs', ar: 'ستيك، Cube، شاشات Fire TV' },
      time: { en: 'About 5 min', ar: 'حوالي 5 دقائق' }, first: { en: 'Downloader, then type 2805086.', ar: 'Downloader ثم اكتب 2805086.' },
      steps: [
        { img: 'firetv-1', en: ['Get Downloader', 'On the Fire TV, open Find, search for Downloader and choose Get.'], ar: ['ثبّت Downloader', 'على Fire TV افتح Find وابحث عن Downloader واختر Get.'], alt: 'The Fire TV store with Downloader found and Get focused' },
        { img: 'firetv-2', en: ['Let Downloader install apps', 'Settings › My Fire TV › Developer options › Install unknown apps › turn on Downloader.'], ar: ['اسمح لـ Downloader بتثبيت التطبيقات', 'الإعدادات › My Fire TV › Developer options › Install unknown apps › فعّل Downloader.'], alt: 'Fire TV settings: Install unknown apps, Downloader on' },
        code, inst, playlist] },
    { id: 'android', logo: 'os-android.svg', bar: 28, color: EASY,
      name: { en: 'Android TV / Google TV' }, models: { en: 'Chromecast, Shield, Sony, TCL, Hisense…', ar: 'Chromecast، Shield، سوني، TCL، هايسنس…' },
      time: { en: 'About 5 min', ar: 'حوالي 5 دقائق' }, first: { en: 'Same as Fire TV: Downloader and 2805086.', ar: 'مثل Fire TV: تطبيق Downloader والرقم 2805086.' },
      steps: [
        { img: 'android-1', en: ['Get Downloader', 'Open Google Play on the TV, search for Downloader and choose Install.'], ar: ['ثبّت Downloader', 'افتح Google Play على الشاشة وابحث عن Downloader واختر Install.'], alt: 'Google Play with Downloader found and Install focused' },
        { img: 'android-2', en: ['Let Downloader install apps', 'Settings › Apps › Security & restrictions › Unknown sources › turn on Downloader.'], ar: ['اسمح لـ Downloader بتثبيت التطبيقات', 'الإعدادات › التطبيقات › الأمان والقيود › مصادر غير معروفة › فعّل Downloader.'], alt: 'Android TV settings: Unknown sources, Downloader on' },
        code, inst, playlist] },
    { id: 'samsung', logo: 'os-samsung.svg', bar: 56, color: MID,
      name: { en: 'Samsung', ar: 'سامسونج' }, models: { en: 'Smart TVs from 2018 on', ar: 'الشاشات الذكية من 2018 وأحدث' },
      time: { en: 'Phone or PC, once', ar: 'موبايل أو كمبيوتر مرة واحدة' }, first: { en: 'Developer Mode, then Apps2Samsung.', ar: 'وضع المطوّر ثم Apps2Samsung.' },
      steps: [
        { img: 'samsung-1', en: ['Open Developer Mode', 'On the TV open Apps, then press 1 2 3 4 5 on the remote. Switch Developer mode On.'], ar: ['افتح وضع المطوّر', 'على الشاشة افتح Apps ثم اضغط 1 2 3 4 5 على الريموت، وشغّل Developer mode.'], alt: 'The Samsung Apps screen with the keys 1 2 3 4 5' },
        { img: 'samsung-2', en: ['Type your phone’s or PC’s address', 'In Host PC IP, type the address of the phone or computer you use next. Then turn the TV off and on.'], ar: ['اكتب عنوان موبايلك أو كمبيوترك', 'في Host PC IP اكتب عنوان الموبايل أو الكمبيوتر الذي ستستخدمه، ثم أطفئ الشاشة وشغّلها.'], alt: 'The Developer mode window with the switch on and a Host PC IP' },
        { img: 'samsung-3', en: ['Install with Apps2Samsung', 'Get Apps2Samsung (Windows, Mac, Linux, Android or iPhone), find Mdluex IPTV and choose Install.'], ar: ['ثبّت بـ Apps2Samsung', 'حمّل Apps2Samsung (ويندوز أو ماك أو لينكس أو أندرويد أو آيفون)، وابحث عن Mdluex IPTV واختر Install.'], alt: 'Apps2Samsung on a phone with Mdluex IPTV and Install', link: 'https://github.com/Apps2Samsung/Apps2Samsung/releases/latest' },
        playlist] },
    { id: 'lg', logo: 'os-lg.svg', bar: 84, color: HARD,
      name: { en: 'LG', ar: 'إل جي' }, models: { en: 'webOS TVs from 2017 on', ar: 'شاشات webOS من 2017 وأحدث' },
      time: { en: 'A PC, once', ar: 'كمبيوتر مرة واحدة' }, first: { en: 'Homebrew Channel, then one switch.', ar: 'Homebrew Channel ثم مفتاح واحد.' },
      steps: [
        { img: 'lg-1', en: ['Turn on Developer Mode', 'Install Developer Mode from the LG Content Store, sign in with an LG account and switch Dev Mode Status on.'], ar: ['شغّل وضع المطوّر', 'ثبّت Developer Mode من متجر LG، وسجّل الدخول بحساب LG، وفعّل Dev Mode Status.'], alt: 'The LG Developer Mode app with Dev Mode Status on' },
        { img: 'lg-2', en: ['Install the Homebrew Channel', 'On a PC on the same Wi-Fi, webOS Dev Manager connects to the TV and installs the Homebrew Channel.'], ar: ['ثبّت Homebrew Channel', 'من كمبيوتر على نفس الواي فاي، يتصل webOS Dev Manager بالشاشة ويثبّت Homebrew Channel.'], alt: 'webOS Dev Manager on a PC with the TV connected', link: 'https://github.com/webosbrew/dev-manager-desktop/releases/latest' },
        { img: 'lg-3', en: ['Turn on non-free apps', 'In the Homebrew Channel open Settings and switch on “webosbrew.org Non-free software”. Mdluex IPTV is in that list.'], ar: ['فعّل التطبيقات غير المجانية', 'في Homebrew Channel افتح Settings وفعّل “webosbrew.org Non-free software”. Mdluex IPTV موجود في هذه القائمة.'], alt: 'Homebrew Channel settings with the non-free software switch on' },
        { img: 'lg-4', en: ['Install Mdluex IPTV', 'Find Mdluex IPTV in the list and install it. New versions arrive there too.'], ar: ['ثبّت Mdluex IPTV', 'ابحث عن Mdluex IPTV في القائمة وثبّته. الإصدارات الجديدة تصل هناك أيضًا.'], alt: 'The Homebrew Channel list with Mdluex IPTV and Install' },
        playlist] },
    { id: 'windows', logo: 'os-pc.svg', bar: 18, color: EASY,
      name: { en: 'Windows PC', ar: 'كمبيوتر ويندوز' }, models: { en: 'Windows 10 and 11', ar: 'ويندوز 10 و11' },
      time: { en: 'About 2 min', ar: 'حوالي دقيقتين' }, first: { en: 'Download, unzip, open MdluexIPTV.exe.', ar: 'حمّل وفك الضغط وافتح MdluexIPTV.exe.' },
      steps: [
        { img: 'win-1', en: ['Download the Windows file', 'A .zip of about 40 MB with the app and FFmpeg inside.'], ar: ['حمّل ملف ويندوز', 'ملف ‎.zip حجمه حوالي 40 ميجابايت وبداخله التطبيق وFFmpeg.'], alt: 'This site with Download for Windows focused', win: true },
        { img: 'win-2', en: ['Unzip it', 'Right-click the file, choose Extract All… and keep the folder, for example in Documents.'], ar: ['فك الضغط', 'اضغط بالزر الأيمن على الملف واختر Extract All… واحفظ المجلد، مثلًا في المستندات.'], alt: 'The zip with the menu item Extract All highlighted' },
        { img: 'win-3', en: ['Open MdluexIPTV.exe', 'The first time Windows may say it protected your PC: click More info, then Run anyway.'], ar: ['افتح MdluexIPTV.exe', 'في أول مرة قد يقول ويندوز إنه حمى جهازك: اضغط More info ثم Run anyway.'], alt: 'Windows protected your PC, with Run anyway highlighted' },
        playlist] }
  ];
  var current = 'firetv', winUrl = 'https://github.com/' + REPO + '/releases/latest';
  var devBox = document.getElementById('devices'), stepsBox = document.getElementById('steps');
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function renderDevices() {
    devBox.innerHTML = DEVICES.map(function (d) {
      var on = d.id === current;
      return '<button type="button" role="tab" class="dev" id="tab-' + d.id + '" aria-controls="stepsPanel" aria-selected="' + on + '" data-id="' + d.id + '">' +
        '<span class="dev-logo"><img src="img/' + d.logo + '" alt="" width="28" height="28"></span>' +
        '<span class="dev-name"><b>' + esc(L(d.name)) + '</b><small>' + esc(L(d.models)) + '</small></span>' +
        '<span class="dev-time"><i style="width:' + d.bar + 'px;background:' + d.color + '"></i>' + esc(L(d.time)) + '</span>' +
        '<span class="dev-step">' + esc(L(d.first)) + '</span>' +
        '<span class="dev-go">' + esc(on ? t('below') : t('show')) + '</span></button>';
    }).join('');
  }
  function renderSteps() {
    var d = DEVICES.filter(function (x) { return x.id === current; })[0];
    document.getElementById('stepsT').textContent = t('install.on', { name: L(d.name) });
    document.getElementById('stepsPanel').setAttribute('aria-labelledby', 'tab-' + d.id);
    stepsBox.innerHTML = d.steps.map(function (s, i) {
      var txt = lang === 'ar' && s.ar ? s.ar : s.en;
      var body = esc(txt[1]).replace(/(mdluex\.github\.io\/mdluex-iptv\/lg\/apps\.json|2805086|MdluexIPTV\.exe)/g, '<code dir="ltr">$1</code>');
      var link = s.win ? ' <a href="' + esc(winUrl) + '">' + (lang === 'ar' ? 'تحميل' : 'Download') + '</a>'
        : s.link ? ' <a href="' + esc(s.link) + '" target="_blank" rel="noopener">' + (lang === 'ar' ? 'الرابط' : 'Get it') + '</a>' : '';
      return '<li><img src="' + IMG + s.img + '.svg" alt="' + esc(s.alt) + '" width="480" height="300" loading="lazy">' +
        '<span class="step-t"><span>' + (i + 1) + '</span><span>' + esc(txt[0]) + '</span></span><p>' + body + link + '</p></li>';
    }).join('');
  }
  devBox.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.dev');
    if (!b) return;
    current = b.getAttribute('data-id');
    renderDevices(); renderSteps();
    try { history.replaceState(null, '', '#' + current); } catch (x) {}
    document.getElementById('tab-' + current).focus();
  });
  // arrow keys move between the device rows (a tab list)
  devBox.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var ids = DEVICES.map(function (d) { return d.id; }), i = ids.indexOf(current);
    i = (i + (e.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length;
    e.preventDefault(); current = ids[i]; renderDevices(); renderSteps(); document.getElementById('tab-' + current).focus();
  });
  var fromHash = (location.hash || '').slice(1);
  if (DEVICES.some(function (d) { return d.id === fromHash; })) current = fromHash;

  /* ---------- downloads: always the newest release ---------- */
  var release = null, failed = false;
  var KINDS = [
    { test: /-android\.apk$/i, logo: 'os-android.svg', en: 'Android TV & Fire TV', ar: 'Android TV و Fire TV' },
    { test: /^MdluexIPTV-v[\d.]+\.zip$/i, logo: 'os-samsung.svg', en: 'Samsung installer (Windows PC)', ar: 'برنامج تثبيت سامسونج (كمبيوتر ويندوز)' },
    { test: /^MdluexIPTV-v[\d.]+\.wgt$/i, logo: 'os-samsung.svg', en: 'Samsung app file', ar: 'ملف تطبيق سامسونج' },
    { test: /-lg-webos\.ipk$/i, logo: 'os-lg.svg', en: 'LG (webOS)', ar: 'إل جي (webOS)' },
    { test: /-lg-installer\.zip$/i, logo: 'os-lg.svg', en: 'LG installer (Windows PC)', ar: 'برنامج تثبيت إل جي (كمبيوتر ويندوز)' },
    { test: /^MdluexIPTV-v[\d.]+-windows\.zip$/i, logo: 'os-pc.svg', en: 'Windows PC', ar: 'كمبيوتر ويندوز' }
  ];
  function niceDate(iso) {
    try { return new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return String(iso).slice(0, 10); }
  }
  function renderRelease(r) {
    var v = String(r.tag_name || '').replace(/^v/, '');
    document.getElementById('relInfo').textContent = t('dl.version', { v: v, d: niceDate(r.published_at) });
    if (r.html_url) document.getElementById('notesLink').href = r.html_url;
    var box = document.getElementById('downloads'), out = '';
    (r.assets || []).forEach(function (a) {
      if (/^MdluexIPTV-v[\d.]+-windows\.zip$/i.test(a.name)) winUrl = a.browser_download_url;
      if (/^MdluexIPTV-Server-v[\d.]+-windows\.zip$/i.test(a.name)) document.getElementById('srvDl').href = a.browser_download_url;
    });
    KINDS.forEach(function (k) {
      var a = (r.assets || []).filter(function (x) { return k.test.test(x.name); })[0];
      if (!a) return;
      out += '<a class="file" href="' + esc(a.browser_download_url) + '"><img src="img/' + k.logo + '" alt="" width="26" height="26"><b>' + esc(lang === 'ar' ? k.ar : k.en) +
        '</b><small dir="ltr">' + esc(a.name) + ' · ' + esc(t('dl.size', { s: (a.size / 1048576).toFixed(1) })) + '</small><span>' + esc(t('dl.get')) + '</span></a>';
    });
    box.innerHTML = out;
    if (current === 'windows') renderSteps();
  }
  function renderFail() {
    document.getElementById('relInfo').textContent = t('dl.fail');
    document.getElementById('downloads').innerHTML = '<a class="file" href="https://github.com/' + REPO + '/releases/latest" target="_blank" rel="noopener"><b>' + esc(t('dl.open')) + '</b><span>GitHub →</span></a>';
  }
  fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (r) { release = r; renderRelease(r); })
    .catch(function () { failed = true; renderFail(); });

  /* ---------- language ---------- */
  function applyLang() {
    html.lang = lang; html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (el) {
      var k = el.getAttribute('data-t');
      if (!(k in originals)) originals[k] = el.textContent;
      el.textContent = lang === 'ar' ? (AR[k] || originals[k]) : originals[k];
    });
    document.querySelectorAll('[data-t-alt]').forEach(function (el) {
      var k = el.getAttribute('data-t-alt');
      if (!(k in origAlt)) origAlt[k] = el.alt;
      el.alt = lang === 'ar' ? (AR[k] || origAlt[k]) : origAlt[k];
    });
    document.querySelectorAll('[data-t-aria]').forEach(function (el) {
      var k = el.getAttribute('data-t-aria');
      if (!(k in origAria)) origAria[k] = el.getAttribute('aria-label');
      el.setAttribute('aria-label', lang === 'ar' ? (AR[k] || origAria[k]) : origAria[k]);
    });
    document.getElementById('langBtn').lang = lang === 'ar' ? 'en' : 'ar';
    document.title = lang === 'ar' ? 'Mdluex IPTV، مشغّل مجاني لاشتراكك الخاص' : 'Mdluex IPTV, a free player for your own subscription';
    renderDevices(); renderSteps();
    if (release) renderRelease(release); else if (failed) renderFail();
  }
  document.getElementById('langBtn').addEventListener('click', function () {
    lang = lang === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('mdx-lang', lang); } catch (e) {}
    applyLang();
  });

  /* ---------- light / dark ---------- */
  document.getElementById('themeBtn').addEventListener('click', function () {
    var dark = html.getAttribute('data-theme') !== 'dark';
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    try { localStorage.setItem('mdx-theme', dark ? 'dark' : 'light'); } catch (e) {}
  });

  /* ---------- copy the Downloader code ---------- */
  var toastEl = document.getElementById('toast'), toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 1800); }
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      var done = function () { toast(t('copied') + ' · ' + text); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
    });
  });

  // the top bar stays on screen; once the page has moved it gets a line under it (same height, so nothing jumps)
  var bar = document.querySelector('.topbar');
  var onScroll = function () { bar.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  applyLang();
})();
