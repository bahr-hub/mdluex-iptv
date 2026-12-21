/* App language: English or Arabic (right-to-left).
   "Automatic" follows the TV's own language; Settings → Language can choose one.
   T('Text {0}', x) returns the text in the current language with {0}, {1}… filled in. */
var I18N = (function () {
  var AR = {
    /* navigation */
    'Home': 'الرئيسية', 'Search': 'بحث', 'Live TV': 'البث المباشر', 'Movies': 'الأفلام', 'Series': 'المسلسلات',
    'My List': 'قائمتي', 'Mdluex Channel': 'قناة Mdluex', 'Settings': 'الإعدادات', 'Quran': 'القرآن الكريم',
    'YouTube Channels': 'قنوات يوتيوب',
    /* general */
    'OK': 'موافق', 'Cancel': 'إلغاء', 'Exit': 'خروج', 'Stay': 'البقاء', 'Back': 'رجوع', 'Open': 'فتح', 'Menu': 'القائمة',
    'Options': 'خيارات', 'Play': 'تشغيل', 'Watch': 'مشاهدة', 'Return': 'رجوع', 'Change': 'تغيير', 'Type': 'كتابة',
    'Results': 'النتائج', 'Delete': 'حذف', 'Edit': 'تعديل', 'Clear': 'مسح', 'Cleared': 'تم المسح', 'Hide': 'إخفاء',
    'Show': 'إظهار', 'On': 'مفعّل', 'Off': 'إيقاف', 'Never': 'أبدًا', 'Save': 'حفظ', 'Add': 'إضافة', 'Remove': 'إزالة',
    'Try again': 'حاول مرة أخرى', 'Something went wrong': 'حدث خطأ ما', 'Exit Mdluex IPTV?': 'الخروج من Mdluex IPTV؟',
    'Exit works on the TV': 'الخروج يعمل على الشاشة فقط', 'just now': 'الآن', '{0} min ago': 'منذ {0} دقيقة',
    '{0} h ago': 'منذ {0} ساعة', '{0} days ago': 'منذ {0} يوم', 'AM': 'ص', 'PM': 'م',
    'Loading {0}…': 'جارٍ تحميل {0}…', 'Demo playback': 'تشغيل تجريبي',
    /* PIN */
    'Enter PIN': 'أدخل الرقم السري', 'Use the number buttons on your remote or the pad below.': 'استخدم أزرار الأرقام في الريموت أو لوحة الأرقام بالأسفل.',
    'Wrong PIN': 'رقم سري خاطئ', 'Locked category': 'قسم مقفل', 'New PIN': 'الرقم السري الجديد', 'Repeat the new PIN': 'أعد إدخال الرقم السري الجديد',
    'PIN changed': 'تم تغيير الرقم السري', 'PINs did not match': 'الرقمان غير متطابقين', 'Enter PIN to change': 'أدخل الرقم السري للتغيير',
    /* playlists & account */
    'Add playlist': 'إضافة قائمة', '+ Add playlist': '+ إضافة قائمة', ' (demo)': ' (تجريبي)', 'Manage playlists': 'إدارة القوائم',
    'Switch playlist': 'تبديل القائمة', 'Switched to {0}': 'تم التبديل إلى {0}', 'Add IPTV playlist': 'إضافة قائمة IPTV',
    'Edit playlist': 'تعديل القائمة', 'Name (anything you like)': 'الاسم (أي اسم تريده)', 'Server address': 'عنوان السيرفر',
    'Username': 'اسم المستخدم', 'Password': 'كلمة المرور', 'My IPTV': 'My IPTV',
    'Server address and username are required.': 'عنوان السيرفر واسم المستخدم مطلوبان.', 'Checking…': 'جارٍ التحقق…',
    'Save & connect': 'حفظ واتصال', 'Connecting…': 'جارٍ الاتصال…', 'expires {0}': 'ينتهي {0}', 'no expiry date': 'بدون تاريخ انتهاء',
    '✓ Connected – account {0}, {1}, connections {2}': '✓ تم الاتصال – الحساب {0}، {1}، الاتصالات {2}',
    'Checking account…': 'جارٍ التحقق من الحساب…', 'Account not checked': 'لم يتم التحقق من الحساب', 'Login rejected': 'تم رفض الدخول',
    'Active': 'نشط', 'Unknown': 'غير معروف', 'Expired': 'منتهي', 'Banned': 'محظور', 'Disabled': 'معطّل',
    'Expired {0}': 'انتهى {0}', 'Expires {0} · {1}': 'ينتهي {0} · {1}', 'No expiry date (unlimited)': 'بدون تاريخ انتهاء (غير محدود)',
    ' (saved)': ' (محفوظ)', 'The server rejected your username or password': 'رفض السيرفر اسم المستخدم أو كلمة المرور',
    'Account status: {0}': 'حالة الحساب: {0}', 'Your subscription ends in {0}': 'ينتهي اشتراكك خلال {0}',
    '{0} – showing your last saved account info': '{0} – يتم عرض آخر بيانات محفوظة للحساب',
    'Server answered with error {0}': 'رد السيرفر بخطأ {0}', 'Server sent an empty reply': 'أرسل السيرفر ردًا فارغًا',
    'Server sent an unreadable reply': 'أرسل السيرفر ردًا غير مفهوم', 'Server took too long to answer': 'استغرق السيرفر وقتًا طويلًا للرد',
    'Cannot reach the server': 'لا يمكن الوصول إلى السيرفر', 'Server reply had no account information': 'رد السيرفر لا يحتوي على بيانات الحساب',
    'The server is behind a protection page that apps cannot pass. Ask your provider for another server address.': 'السيرفر خلف صفحة حماية لا تستطيع التطبيقات تجاوزها. اطلب من مزود الخدمة عنوان سيرفر آخر.',
    'This address answered with a web page, not IPTV data. Check the server address.': 'هذا العنوان رد بصفحة ويب وليس ببيانات IPTV. تأكد من عنوان السيرفر.',
    'The server refused the connection (error {0}). Check the username and password, or ask your provider if your address is blocked.': 'رفض السيرفر الاتصال (خطأ {0}). تأكد من اسم المستخدم وكلمة المرور، أو اسأل مزود الخدمة إن كان عنوانك محظورًا.',
    'Nothing found at this address (error 404). Check the server address and port.': 'لا يوجد شيء على هذا العنوان (خطأ 404). تأكد من عنوان السيرفر والمنفذ.',
    "The provider's server has a problem (error {0}). This is on the provider's side: try again later or ask your provider.": 'سيرفر مزود الخدمة به مشكلة (خطأ {0}). المشكلة من جهة المزود: حاول لاحقًا أو تواصل مع مزود الخدمة.',
    /* home & cards */
    'Continue Watching': 'متابعة المشاهدة', 'Recently Added': 'المضاف حديثًا', 'Recently Added Movies': 'أفلام مضافة حديثًا',
    'Recently Updated Series': 'مسلسلات محدثة حديثًا', 'My List · Movies': 'قائمتي · أفلام', 'My List · Series': 'قائمتي · مسلسلات',
    'Recently Watched Channels': 'قنوات شاهدتها مؤخرًا', 'Featured on Mdluex Industries': 'مميز على Mdluex Industries',
    'Movie': 'فيلم', 'Episodes': 'الحلقات', 'More info': 'المزيد', 'Resume': 'استئناف', 'Start over': 'من البداية',
    '{0} left': 'متبقي {0}', 'Season {0} · Episode {1}': 'الموسم {0} · الحلقة {1}', 'Resume from {0}': 'استئناف من {0}',
    'Continue watching?': 'متابعة المشاهدة؟', 'Play from start': 'تشغيل من البداية', 'Resume {0}': 'استئناف {0}',
    'Remove from Continue Watching': 'إزالة من متابعة المشاهدة', 'Removed from Continue Watching': 'تمت الإزالة من متابعة المشاهدة',
    'Add to My List': 'إضافة إلى قائمتي', 'Remove from My List': 'إزالة من قائمتي', 'Added to My List': 'تمت الإضافة إلى قائمتي',
    'Removed from My List': 'تمت الإزالة من قائمتي', 'Favorite': 'المفضلة', 'Zap while watching': 'تقليب القنوات أثناء المشاهدة',
    'Live TV, movies and series from your IPTV account – plus the Mdluex Industries channel.': 'قنوات مباشرة وأفلام ومسلسلات من حساب الـ IPTV الخاص بك – بالإضافة إلى قناة Mdluex Industries.',
    'Watch Mdluex Channel': 'شاهد قناة Mdluex', 'Try demo': 'جرّب العرض التجريبي', 'Demo': 'تجريبي',
    'Press the yellow button': 'اضغط الزر الأصفر', 'Press ☰': 'اضغط ☰', 'Hold OK': 'اضغط مطوّلًا على OK',
    '{0} on a channel to add it here.': '{0} على أي قناة لإضافتها هنا.', 'No channels here.': 'لا توجد قنوات هنا.',
    'Your list is empty. {0} on any channel, movie or series to add it.': 'قائمتك فارغة. {0} على أي قناة أو فيلم أو مسلسل لإضافته.',
    'All Movies': 'كل الأفلام', 'All Series': 'كل المسلسلات', 'Channels': 'القنوات', 'Nothing here yet.': 'لا يوجد شيء هنا بعد.',
    'NOW · ': 'الآن · ', 'No TV guide for this channel.': 'لا يوجد دليل برامج لهذه القناة.',
    'Cast: ': 'الممثلون: ', 'Director': 'إخراج', 'Creator': 'صانع العمل', 'Actors and creators': 'ممثلون وصنّاع', 'Cast and crew': 'طاقم العمل', 'Skip step (◀ ▶ while watching)': 'مقدار التقديم والترجيع (◀ ▶ أثناء المشاهدة)', '{0} seconds': '{0} ثانية', '{0}p · no ads': '{0}p · بدون إعلانات', 'No ads, when YouTube allows it': 'بدون إعلانات، عندما يسمح يوتيوب', '1 title': 'عنوان واحد', '{0} titles': '{0} عنوان', 'Nothing with {0} in your playlist.': 'لا يوجد شيء لـ {0} في قائمتك.', 'Director: ': 'الإخراج: ', 'Genre: ': 'النوع: ', 'Season {0}': 'الموسم {0}',
    'Play S{0}:E{1}': 'تشغيل م{0}:ح{1}', 'Resume S{0}:E{1}': 'استئناف م{0}:ح{1}', 'S{0}:E{1}': 'م{0}:ح{1}', 'E{0}': 'ح{0}',
    'Episode {0}': 'الحلقة {0}', 'No episodes.': 'لا توجد حلقات.',
    'Search channels, movies, series, actors and Mdluex videos…': 'ابحث في القنوات والأفلام والمسلسلات والممثلين وفيديوهات Mdluex…',
    '{0} found': 'وُجد {0}', 'No results for "{0}".': 'لا توجد نتائج لـ "{0}".', 'Videos': 'الفيديوهات', 'Shorts': 'Shorts',
    'Playlists': 'قوائم التشغيل', 'Playlist': 'قائمة تشغيل', 'Playlist · {0}': 'قائمة تشغيل · {0}', '{0} videos': '{0} فيديو',
    '1 video': 'فيديو واحد', 'Featured video': 'فيديو مميز', 'Videos ({0})': 'الفيديوهات ({0})', 'Shorts ({0})': 'Shorts ({0})',
    'Playlists ({0})': 'قوائم التشغيل ({0})', 'Tabs · Videos': 'الأقسام · الفيديوهات', 'Channel': 'القناة', 'YouTube': 'يوتيوب',
    'Mdluex Industries': 'Mdluex Industries',
    'Mdluex Industries is always on': 'قناة Mdluex Industries ثابتة دائمًا', 'Open channel': 'فتح القناة', 'Remove channel': 'إزالة القناة',
    'Remove {0}?': 'إزالة {0}؟', 'Its videos will no longer show in the app.': 'لن تظهر فيديوهاتها في التطبيق بعد الآن.', 'Removed {0}': 'تمت إزالة {0}',
    'Always on': 'ثابتة دائمًا', 'Add channel': 'إضافة قناة', 'Videos from your channels also show on Home.': 'فيديوهات قنواتك تظهر أيضًا في الرئيسية.',
    'Channel name, @handle or link…': 'اسم القناة أو @المعرّف أو الرابط…',
    'Type a channel name, an @handle or a channel link. Press OK on the box to open the keyboard.': 'اكتب اسم القناة أو @المعرّف أو رابط القناة. اضغط OK على الخانة لفتح لوحة المفاتيح.',
    'No channels found for "{0}".': 'لا توجد قنوات لـ "{0}".', 'Added': 'مضافة', 'This channel is already in your list': 'هذه القناة موجودة بالفعل في قائمتك',
    'Added {0}': 'تمت إضافة {0}', 'Could not reach YouTube. Check the internet connection and try again.': 'تعذّر الوصول إلى يوتيوب. تحقق من الاتصال بالإنترنت وحاول مرة أخرى.',
    /* Quran */
    'Listen and read along: the verse and the word being recited light up as you listen.': 'استمع واقرأ معه: تضيء الآية والكلمة التي تُتلى أثناء الاستماع.',
    'Turn the page': 'تقليب الصفحة',
    'Page {0} · Juz {1}': 'الصفحة {0} · الجزء {1}', 'Small': 'صغير', 'Large': 'كبير', 'Larger': 'أكبر', 'Largest': 'الأكبر',
    'Makki': 'مكية','Madani': 'مدنية', '{0} verses': '{0} آية', 'Continue: {0}, verse {1}': 'متابعة: {0}، الآية {1}',
    'Reciter: {0}': 'القارئ: {0}', 'Reciter': 'القارئ', 'Reciter ({0})': 'القارئ ({0})',
    'Each word lights up': 'تظليل كل كلمة', 'Each verse lights up': 'تظليل كل آية', 'No highlighting': 'بدون تظليل', '{0} has not recorded this surah.': 'لم يسجّل {0} هذه السورة.', 'Listen & read': 'استماع وقراءة', 'Verse {0} of {1}': 'الآية {0} من {1}',
    'Previous · next verse': 'الآية السابقة · التالية', 'Next · previous surah': 'السورة التالية · السابقة',
    'Could not play this recitation': 'تعذّر تشغيل هذه التلاوة', 'Repeat the current verse': 'تكرار الآية الحالية',
    'Tajweed colour guide': 'دليل ألوان التجويد', 'Tajweed colours': 'ألوان التجويد', 'Colour guide on the page': 'دليل الألوان بجانب الصفحة', 'Tafsir': 'التفسير', 'Tafsir of this verse': 'تفسير هذه الآية', 'Tafsir beside the page': 'التفسير بجانب الصفحة', 'Tafsir language': 'لغة التفسير', 'Tafsir edition': 'كتاب التفسير', 'Next surah': 'السورة التالية', 'Previous surah': 'السورة السابقة', 'Tajweed': 'التجويد', 'Recitation': 'التلاوة', 'Surahs': 'السور', 'No reciters found': 'لا يوجد قارئ بهذا الاسم', 'Search reciters': 'ابحث عن قارئ', 'Choose a reciter': 'اختر القارئ', 'Nothing to show for this verse.': 'لا يوجد تفسير لهذه الآية.', 'Could not load it. Check the internet connection.': 'تعذّر التحميل. تحقّق من اتصال الإنترنت.', 'Tajweed colours could not be loaded': 'تعذّر تحميل ألوان التجويد', 'Could not load the list of tafsirs': 'تعذّر تحميل قائمة التفاسير', 'Thanks': 'شكر وتقدير', 'Quran tajweed and tafsir by Abdelrahman Ahmed Ismail': 'تجويد وتفسير القرآن: عبد الرحمن أحمد إسماعيل', 'Nothing found': 'لا توجد نتائج',
    'Continues to the next surah': 'سينتقل إلى السورة التالية', 'Stops at the end of the surah': 'سيتوقف عند نهاية السورة',
    'About this surah': 'عن هذه السورة', 'Word by word': 'كلمة بكلمة',
    'Could not open the stream. If it happens with every video, allow FFmpeg (ffmpeg.exe, beside the app) in the firewall or antivirus of this PC.': 'تعذّر فتح البث. إذا تكرّر ذلك مع كل فيديو فاسمح لـ FFmpeg (ملف ffmpeg.exe بجانب التطبيق) في جدار الحماية أو مضاد الفيروسات على هذا الكمبيوتر.',
    'Your playlists and settings were restored from the copy on this TV': 'تمت استعادة قوائمك وإعداداتك من النسخة المحفوظة على هذا التلفزيون',
    'Continue to the next surah': 'الانتقال إلى السورة التالية', 'Text size': 'حجم الخط', 'Extra large': 'كبير جدًا', 'All surahs': 'كل السور',
    'Repeating this verse': 'جارٍ تكرار هذه الآية', 'Repeat off': 'تم إيقاف التكرار',
    'Could not load the Quran. Check the internet connection.': 'تعذّر تحميل القرآن. تحقق من الاتصال بالإنترنت.',
    /* settings */
    'Account': 'الحساب', 'Status': 'الحالة', 'Expires': 'ينتهي', 'Days left': 'الأيام المتبقية', 'Connections': 'الاتصالات',
    'Could not reach the server ({0}). Showing account info saved {1}.': 'تعذّر الوصول إلى السيرفر ({0}). يتم عرض بيانات الحساب المحفوظة {1}.',
    'unknown error': 'خطأ غير معروف', 'Checked {0}.': 'آخر تحقق {0}.', 'Refresh account info': 'تحديث بيانات الحساب',
    'Use this playlist': 'استخدام هذه القائمة', 'Delete "{0}"?': 'حذف "{0}"؟',
    'Its favorites and watch history will be removed too.': 'سيتم حذف المفضلة وسجل المشاهدة الخاصين بها أيضًا.',
    'Playlist deleted': 'تم حذف القائمة', 'Playback': 'التشغيل', 'Auto-play next episode': 'تشغيل الحلقة التالية تلقائيًا',
    'Video previews in the banner': 'معاينة الفيديو في البانر', 'Off (pictures only)': 'إيقاف (صور فقط)',
    'Live TV stream type': 'نوع بث القنوات المباشرة', 'Play (Space)': 'تشغيل (مسافة)', 'Pause (Space)': 'إيقاف مؤقت (مسافة)', 'Back 10 seconds (◀)': 'رجوع 10 ثوانٍ (◀)', 'Forward 10 seconds (▶)': 'تقديم 10 ثوانٍ (▶)', 'Mute': 'كتم الصوت', 'Previous channel': 'القناة السابقة', 'Next channel': 'القناة التالية', 'Channel list': 'قائمة القنوات', 'Favourite': 'المفضلة', 'Audio, subtitles and more': 'الصوت والترجمة والمزيد', 'Back': 'رجوع', 'Full screen': 'ملء الشاشة', 'On (F11, Esc to leave)': 'تشغيل (F11، و Esc للخروج)', 'Off (F11)': 'إيقاف (F11)', 'The stream stopped. Reconnecting…': 'توقف البث. جارٍ إعادة الاتصال…', 'The stream did not start': 'لم يبدأ البث', 'Stalker portal (MAC)': 'بوابة Stalker (MAC)', 'Portal address': 'عنوان البوابة', 'MAC address': 'عنوان MAC', 'Enter the portal address and the MAC address your provider registered for you.': 'أدخل عنوان البوابة وعنوان MAC الذي سجّله لك المزوّد.', "On this TV, Stalker portals work through Mdluex IPTV Server: add the portal (address and MAC) in the server's admin page, then add your server here under \"My home server\".": 'على هذه الشاشة تعمل بوابات Stalker عبر Mdluex IPTV Server: أضف البوابة (العنوان وعنوان MAC) في صفحة إدارة السيرفر، ثم أضف السيرفر هنا من «سيرفري المنزلي».', 'On this TV, Stalker portals work through Mdluex IPTV Server.': 'على هذه الشاشة تعمل بوابات Stalker عبر Mdluex IPTV Server.', 'The MAC address should look like 00:1A:79:12:34:56.': 'يجب أن يكون عنوان MAC بهذا الشكل 00:1A:79:12:34:56.', 'The portal did not accept this MAC address.': 'البوابة لم تقبل عنوان MAC هذا.', 'The portal says this device is blocked or not activated.': 'البوابة تقول إن هذا الجهاز محظور أو غير مفعّل.', 'The portal did not give a play address.': 'البوابة لم تُرسل عنوان التشغيل.', 'Reload lists and details': 'إعادة تحميل القوائم والتفاصيل', 'Lists will load fresh from the server': 'سيتم تحميل القوائم من جديد من السيرفر', 'Checking the available qualities…': 'جارٍ التحقق من الجودات المتاحة…', 'This video comes in one quality only': 'هذا الفيديو متاح بجودة واحدة فقط', 'Audio {0}': 'الصوت {0}', 'Fix audio / picture sync': 'إصلاح تزامن الصوت والصورة', 'Audio and picture lined up again': 'تمت مزامنة الصوت والصورة من جديد', 'Quality': 'الجودة', 'Auto (best for your connection)': 'تلقائي (الأفضل لسرعة اتصالك)', 'Quality: {0}': 'الجودة: {0}', 'Auto': 'تلقائي', 'Video quality': 'جودة الفيديو', 'Up to {0}': 'حتى {0}', 'Lower quality uses less internet (for videos that offer several qualities)': 'الجودة الأقل تستهلك إنترنت أقل (للفيديوهات التي تتوفر بأكثر من جودة)', 'Try HLS if channels freeze or fail': 'جرّب HLS إذا توقفت القنوات أو لم تعمل',
    'Parental control': 'الرقابة الأبوية', 'Lock adult categories': 'قفل أقسام الكبار', 'Hide 18+ and adult content': 'إخفاء محتوى +18 والكبار',
    'Move with arrows': 'تحريك بالأسهم', 'Ad: your video starts right after it': 'إعلان: سيبدأ الفيديو مباشرة بعده', 'This channel': 'هذه القناة', 'Previous video': 'الفيديو السابق', 'Watch the trailer': 'مشاهدة الإعلان', 'Next: S{0}:E{1}': 'التالي: م{0}:ح{1}', 'Recent problems': 'مشاكل حديثة', 'Arrange categories': 'ترتيب الأقسام', 'This category': 'هذا القسم', 'Sort all categories': 'ترتيب كل الأقسام', 'A to Z': 'من أ إلى ي', 'Z to A': 'من ي إلى أ', 'Most titles first': 'الأكثر عناوين أولًا', "Provider's order": 'ترتيب السيرفر', 'Categories sorted': 'تم ترتيب الأقسام', 'Counting titles…': 'جارٍ عدّ العناوين…', '{0} noted': 'تم تسجيل {0}', 'Clear the list': 'مسح القائمة', 'Trending this week': 'الأكثر رواجًا هذا الأسبوع', 'Top on {0}': 'الأفضل على {0}', 'None of these titles are in your playlist.': 'لا يوجد أي من هذه العناوين في قائمتك.', 'Trailer: {0}': 'إعلان: {0}', '360p · no ads': '360p · بدون إعلانات', 'HD · YouTube player (ads hidden)': 'HD · مشغل يوتيوب (الإعلانات مخفية)', 'YouTube without ads (360p)': 'يوتيوب بدون إعلانات (360p)', 'Next video': 'الفيديو التالي', 'Next / previous video': 'الفيديو التالي / السابق', 'Next video in {0}s': 'الفيديو التالي خلال {0} ث', 'Auto-play next YouTube video': 'تشغيل فيديو يوتيوب التالي تلقائيًا', 'Play next video': 'تشغيل الفيديو التالي', 'Autoplay channel videos': 'تشغيل فيديوهات القناة تلقائيًا', 'That was the last video of this channel': 'كان هذا آخر فيديو في القناة', 'No next video from this channel': 'لا يوجد فيديو تالٍ في هذه القناة', 'Next: {0}': 'التالي: {0}', "Autoplay on: the channel's next video plays when this one ends": 'التشغيل التلقائي مفعّل: يبدأ فيديو القناة التالي عند انتهاء هذا', 'Autoplay off': 'التشغيل التلقائي متوقف', 'Move to top': 'نقل إلى الأعلى', 'Move up': 'تحريك لأعلى', 'Move down': 'تحريك لأسفل',
    'Move to bottom': 'نقل إلى الأسفل', 'Reset category order': 'إعادة ترتيب الأقسام الأصلي', 'Category order reset': 'تمت إعادة الترتيب الأصلي',
    'Move with ▲ ▼, then press OK': 'حرّك بـ ▲ ▼ ثم اضغط OK', 'Category order saved': 'تم حفظ ترتيب الأقسام',
    'Adult and 18+ categories and titles are hidden': 'تم إخفاء أقسام وعناوين الكبار و+18',
    'Adult and 18+ content is shown again': 'تم إظهار محتوى الكبار و+18 مرة أخرى',
    'This title is 18+ and is hidden by your settings': 'هذا العنوان +18 ومخفي حسب إعداداتك',
    'Not safe to watch with family or children: this may contain adult or 18+ content.': 'غير مناسب للمشاهدة مع العائلة أو الأطفال: قد يحتوي على محتوى للكبار أو +18.',
    'Change PIN': 'تغيير الرقم السري',
    'Default is 0000': 'الافتراضي 0000', 'General': 'عام', 'Clock format': 'تنسيق الساعة', '24-hour (17:30)': '24 ساعة (17:30)',
    '12-hour (5:30 PM)': '12 ساعة (5:30 م)', 'Clear watch history': 'مسح سجل المشاهدة',
    'Mdluex Quran icon in the apps list': 'أيقونة Mdluex Quran في قائمة التطبيقات', 'Mdluex Quran shortcut (desktop and Start)': 'اختصار Mdluex Quran (سطح المكتب وقائمة ابدأ)',
    'This TV did not allow the Quran icon': 'لم يسمح هذا التلفزيون بأيقونة القرآن', 'The Mdluex Quran icon opens the Quran directly': 'أيقونة Mdluex Quran تفتح القرآن مباشرة',
    'The Mdluex Quran icon is removed': 'تمت إزالة أيقونة Mdluex Quran', 'Added by the installer': 'يضيفها برنامج التثبيت',
    'On Samsung TVs the Quran icon is a small separate app, added by the Windows installer. To remove it, delete "Mdluex Quran" from the TV\'s apps list.': 'في تلفزيونات سامسونج أيقونة القرآن تطبيق صغير منفصل يضيفه برنامج التثبيت على ويندوز. لإزالتها احذف «Mdluex Quran» من قائمة تطبيقات التلفزيون.', 'Clear watch history?': 'مسح سجل المشاهدة؟',
    'Continue Watching and resume points will be removed for this playlist.': 'سيتم حذف متابعة المشاهدة ونقاط الاستئناف لهذه القائمة.',
    'History cleared': 'تم مسح السجل', 'Clear recently watched channels': 'مسح القنوات التي شاهدتها مؤخرًا', 'About': 'حول التطبيق',
    'Mdluex IPTV {0} · by Mdluex Industries': 'Mdluex IPTV {0} · من Mdluex Industries',
    'Website': 'الموقع الرسمي', 'Mdluex IPTV is only a player with no content of its own. Use it only with content you have the right to watch.': 'Mdluex IPTV مجرد مشغّل بدون أي محتوى خاص به. استخدمه فقط مع محتوى يحق لك مشاهدته.', 'IPTV provider': 'مزوّد IPTV', 'My home server': 'سيرفري المنزلي',
    'Your own Mdluex IPTV Server on this network: press Find my server, then type one of its accounts.': 'سيرفر Mdluex IPTV الخاص بك على هذه الشبكة: اضغط «ابحث عن السيرفر» ثم اكتب أحد حساباته.',
    "Check the server address and your internet connection. If it still fails, the provider’s server may be down — try again later or ask your provider.": 'تحقّق من عنوان السيرفر ومن اتصالك بالإنترنت. إن استمرت المشكلة فقد يكون سيرفر المزوّد متوقفًا — حاول لاحقًا أو تواصل مع المزوّد.', 'No internet connection – waiting for it to come back…': 'لا يوجد اتصال بالإنترنت – في انتظار عودته…', 'Back online': 'عاد الاتصال بالإنترنت', 'Subtitle style': 'شكل الترجمة', 'Font': 'الخط', 'Size': 'الحجم', 'Standard': 'العادي', 'Tajawal (bold, outlined)': 'تجوال (عريض بإطار)',
    'Naskh (classic, boxed)': 'نسخ (كلاسيكي بخلفية)', 'Medium': 'متوسط', 'Reconnecting… ({0} of 3)': 'جارٍ إعادة الاتصال… ({0} من 3)', 'Loading…': 'جارٍ التحميل…', 'Loading the Quran…': 'جارٍ تحميل القرآن الكريم…', 'Loading the surah…': 'جارٍ تحميل السورة…', 'Important': 'مهم', 'Legal notice': 'إخلاء المسؤولية', 'Only a player – no content included': 'مشغّل فقط – بدون أي محتوى',
    'Mdluex IPTV is only a player. It includes no channels, movies or series, and does not provide hacked, pirated or any illegal content. You are responsible for what you watch and for having the right to it; any misuse is not the responsibility of the app or its author.': 'Mdluex IPTV مجرد مشغّل. لا يحتوي على أي قنوات أو أفلام أو مسلسلات، ولا يوفّر أي محتوى مقرصن أو مخترق أو غير قانوني. أنت المسؤول عمّا تشاهده وعن امتلاكك حق مشاهدته، وأي إساءة استخدام ليست مسؤولية التطبيق أو مطوّره.',
    'Mdluex IPTV is only a media player. It does not provide, host, sell or include any channels, movies, series, playlists or other content, and it is not connected to any IPTV provider.': 'Mdluex IPTV مجرد مشغّل وسائط. لا يوفّر ولا يستضيف ولا يبيع ولا يتضمّن أي قنوات أو أفلام أو مسلسلات أو قوائم تشغيل أو أي محتوى آخر، وليس تابعًا لأي مزوّد IPTV.',
    'It does not provide hacked, pirated, cracked or otherwise illegal content, and it must not be used to watch such content.': 'لا يوفّر أي محتوى مخترق أو مقرصن أو مكسور الحماية أو غير قانوني بأي شكل، ولا يجوز استخدامه لمشاهدة مثل هذا المحتوى.',
    'You alone are responsible for the content you open in the app and for having the right or licence to watch it. Use it only with content and subscriptions you are legally allowed to use.': 'أنت وحدك المسؤول عن المحتوى الذي تفتحه في التطبيق وعن امتلاكك حق أو ترخيص مشاهدته. استخدمه فقط مع محتوى واشتراكات يحق لك قانونًا استخدامها.',
    'The author (Mahmoud Salah / Mdluex Industries) is not responsible for any misuse of Mdluex IPTV or Mdluex IPTV Server.': 'المطوّر (محمود صلاح / Mdluex Industries) غير مسؤول عن أي إساءة استخدام لتطبيق Mdluex IPTV أو سيرفر Mdluex IPTV.',
    'Find my server': 'ابحث عن السيرفر', 'Searching your home network…': 'جارٍ البحث في شبكة منزلك…', 'Found. Choose your server:': 'تم العثور عليه. اختر السيرفر:',
    'version {0}': 'الإصدار {0}', 'Or type the server code': 'أو اكتب رمز السيرفر', 'Find': 'بحث', 'Looking…': 'جارٍ البحث…', 'Use it anyway': 'استخدمه على أي حال',
    'No server found on this network. Type the server code instead (the server shows it when it starts, and on its dashboard).': 'لم يُعثر على سيرفر في هذه الشبكة. اكتب رمز السيرفر بدلًا من ذلك (يظهر عند تشغيل السيرفر وفي لوحة التحكم).',
    'The server code has 6 letters and numbers.': 'رمز السيرفر مكوّن من 6 حروف وأرقام.',
    'No server with this code. Check the code, and that the server is running and online.': 'لا يوجد سيرفر بهذا الرمز. تأكّد من الرمز، وأن السيرفر يعمل ومتصل بالإنترنت.',
    "Found the server at {0}, but this TV can't reach it. Allow it in Windows Firewall on that PC, and make sure both are on the same network.": 'وُجد السيرفر على {0}، لكن هذا التلفزيون لا يصل إليه. اسمح له في جدار حماية ويندوز على ذلك الكمبيوتر، وتأكّد أن الجهازين على نفس الشبكة.',
    '"localhost" means this TV itself: type the address of the PC running the server, like http://192.168.1.20:8080.': 'كلمة "localhost" تعني التلفزيون نفسه: اكتب عنوان الكمبيوتر الذي يعمل عليه السيرفر، مثل http://192.168.1.20:8080.',
    'Check the address and port, that the server is running, and that Windows Firewall on that PC allows it (Private and Public networks).': 'تحقّق من العنوان والمنفذ (port)، وأن السيرفر يعمل، وأن جدار حماية ويندوز على ذلك الكمبيوتر يسمح له (الشبكات الخاصة والعامة).', 'Highlight timing': 'توقيت التظليل', 'No delay': 'بدون تأخير', 'Slightly later': 'متأخر قليلًا',
    'Normal (TV)': 'عادي (للتلفزيون)', 'Later': 'متأخر', 'Much later': 'متأخر كثيرًا', '{0} s after the voice': 'بعد الصوت بـ {0} ث', 'With the audio clock': 'مع ساعة الصوت', 'Subscribe': 'اشترك', 'Subscribe to {0}': 'اشترك في {0}',
    'Scan with your phone camera: YouTube opens and asks you to subscribe in one tap.': 'امسح الرمز بكاميرا هاتفك: سيفتح يوتيوب ويطلب منك الاشتراك بضغطة واحدة.',
    'Press Subscribe under the video': 'اضغط «اشتراك» تحت الفيديو', 'Close': 'إغلاق', 'Support Mdluex IPTV': 'ادعم Mdluex IPTV', 'Donate': 'تبرّع',
    'Mdluex IPTV is free. If you enjoy it, you can support it: scan a code with your phone camera.': 'تطبيق Mdluex IPTV مجاني. إن أعجبك يمكنك دعمه: امسح أحد الرمزين بكاميرا هاتفك.',
    'Subscribe to Mdluex Industries on YouTube': 'اشترك في قناة Mdluex Industries على يوتيوب', 'Support & commercial use': 'الدعم والاستخدام التجاري',
    'Language': 'اللغة', 'Automatic (TV language)': 'تلقائي (لغة الشاشة)', 'English': 'English', 'العربية': 'العربية',
    /* player */
    'Play / Pause': 'تشغيل / إيقاف مؤقت', 'Seek': 'تقديم / ترجيع', 'Audio · Subtitles · More': 'الصوت · الترجمة · المزيد',
    'Blue: Next episode': 'الأزرق: الحلقة التالية', 'Change channel': 'تغيير القناة', 'Channel list': 'قائمة القنوات', 'Info': 'معلومات',
    'Now: {0}': 'الآن: {0}', '{0}  Next: {1}': '{0}  التالي: {1}', 'LIVE': 'مباشر', 'Playback problem': 'مشكلة في التشغيل',
    'Switch to {0}': 'التبديل إلى {0}', 'Next episode in {0}s': 'الحلقة التالية خلال {0} ث', 'Up next': 'التالي',
    'Play now': 'تشغيل الآن', 'Audio': 'الصوت', 'Subtitles': 'الترجمة', 'Picture': 'الصورة', 'Fit to screen': 'ملاءمة الشاشة',
    'Stretch': 'تمديد', 'Original aspect': 'الأبعاد الأصلية', 'More': 'المزيد', 'Sleep timer': 'مؤقّت النوم',
    'Restart from beginning': 'إعادة من البداية', 'Next episode': 'الحلقة التالية', 'Audio: {0}': 'الصوت: {0}',
    'Subtitles: {0}': 'الترجمة: {0}', '{0} minutes': '{0} دقيقة', 'Sleep timer: playback stopped': 'مؤقّت النوم: تم إيقاف التشغيل',
    'Playback will stop in {0}': 'سيتوقف التشغيل خلال {0}', 'Sleep timer off': 'تم إيقاف مؤقّت النوم',
    'Restarted from the beginning': 'تمت الإعادة من البداية', 'Added to favorites': 'تمت الإضافة إلى المفضلة',
    'Removed from favorites': 'تمت الإزالة من المفضلة', 'Add to favorites': 'إضافة إلى المفضلة', 'Remove from favorites': 'إزالة من المفضلة',
    'Quality': 'الجودة', 'Speed': 'السرعة', 'Normal': 'عادي', 'No subtitles for this video': 'لا توجد ترجمة لهذا الفيديو',
    'Open in YouTube app': 'فتح في تطبيق يوتيوب', 'Quality: {0}': 'الجودة: {0}', 'Speed: {0}': 'السرعة: {0}',
    'Auto': 'تلقائي', 'Track {0}': 'مسار {0}', 'Subtitle {0}': 'ترجمة {0}',
    'Reconnecting…': 'جارٍ إعادة الاتصال…', 'Play next': 'تشغيل التالي', 'Channel {0}': 'قناة {0}',
    'Channel {0} is not in this list': 'القناة {0} غير موجودة في هذه القائمة', 'Resuming from {0}': 'استئناف من {0}',
    'Episode not found': 'الحلقة غير موجودة', 'YouTube error {0}': 'خطأ يوتيوب {0}',
    '{0}. You can open it in the YouTube app instead.': '{0}. يمكنك فتحه في تطبيق يوتيوب بدلًا من ذلك.',
    'Invalid video': 'فيديو غير صالح', 'The TV cannot play this video': 'لا تستطيع الشاشة تشغيل هذا الفيديو',
    'Video not found or private': 'الفيديو غير موجود أو خاص', 'The owner does not allow playing this video in apps': 'صاحب الفيديو لا يسمح بتشغيله داخل التطبيقات',
    'YouTube rejected the player': 'رفض يوتيوب المشغّل', 'Could not load the YouTube player': 'تعذّر تحميل مشغّل يوتيوب',
    'Could not open the YouTube app': 'تعذّر فتح تطبيق يوتيوب',
    /* more screens */
    '12-hour': '12 ساعة', '24-hour': '24 ساعة', '5:30 PM': '5:30 م', 'Add your IPTV account': 'أضف حساب الـ IPTV الخاص بك',
    'Live TV, movies and series need an IPTV playlist. Mdluex Channel works without one.': 'القنوات المباشرة والأفلام والمسلسلات تحتاج قائمة IPTV. قناة Mdluex تعمل بدونها.',
    'All Channels': 'كل القنوات', 'Favorite Channels': 'القنوات المفضلة', 'Favorites': 'المفضلة', 'Recently Watched': 'شاهدتها مؤخرًا',
    'All your connections are in use. If streams fail, close the app on your other devices.': 'كل اتصالاتك مستخدمة. إذا لم يعمل البث، أغلق التطبيق على أجهزتك الأخرى.',
    'Continue watching': 'متابعة المشاهدة', 'Recently added': 'أضيف حديثًا', 'Mdluex Industries · YouTube': 'Mdluex Industries · يوتيوب',
    'Current PIN': 'الرقم السري الحالي', 'Repeat new PIN': 'أعد إدخال الرقم السري الجديد', 'Start from the beginning': 'من البداية',
    'Enter the Xtream login your IPTV provider gave you. Press OK on a box to type.': 'أدخل بيانات Xtream التي أعطاها لك مزوّد الـ IPTV. اضغط OK على أي خانة للكتابة.',
    'Press Save again to keep it anyway.': 'اضغط حفظ مرة أخرى للإبقاء عليها على أي حال.', 'Test connection': 'اختبار الاتصال',
    'The server rejected this username or password.': 'رفض السيرفر اسم المستخدم أو كلمة المرور.',
    'This series has no episodes yet.': 'هذا المسلسل لا يحتوي على حلقات بعد.',
    'Type at least 2 letters. Press OK on the box to open the keyboard.': 'اكتب حرفين على الأقل. اضغط OK على الخانة لفتح لوحة المفاتيح.',
    '{0} min': '{0} دقيقة', '✓ Watched': '✓ تمت المشاهدة', 'HLS (m3u8)': 'HLS (m3u8)', 'MPEG-TS (ts)': 'MPEG-TS (ts)',
    '🔒 Locked. Press OK on the category and enter your PIN.': '🔒 مقفل. اضغط OK على القسم وأدخل الرقم السري.',
    '🔒 This category is locked. Press OK on it and enter your PIN.': '🔒 هذا القسم مقفل. اضغط OK عليه وأدخل الرقم السري.',
    'No results for "{0}".': 'لا توجد نتائج لـ "{0}".',
    'Episodes': 'الحلقات', 'Next / previous episode': 'الحلقة التالية / السابقة', 'Previous episode': 'الحلقة السابقة', 'None': 'لا يوجد',
    'All episodes': 'كل الحلقات', 'Playing': 'يُعرض الآن', 'No episodes in this season.': 'لا توجد حلقات في هذا الموسم.',
    '▲▼ Move   OK Play': '▲▼ تنقّل   OK تشغيل', '◀▶ Season': '◀▶ الموسم', 'BACK Close': 'BACK إغلاق',
    'Waiting for your phone…': 'في انتظار هاتفك…', '✓ Received from your phone': '✓ تم الاستلام من هاتفك',
    'This code has expired. Close this window and open it again for a new one.': 'انتهت صلاحية هذا الرمز. أغلق هذه النافذة وافتحها مرة أخرى للحصول على رمز جديد.',
    'Easier: use your phone': 'أسهل: استخدم هاتفك', 'Scan this code with your phone camera, type the login there and press Send. It appears here by itself.': 'امسح هذا الرمز بكاميرا هاتفك، واكتب بيانات الدخول هناك ثم اضغط إرسال. ستظهر هنا تلقائيًا.',
    '🔒 Sent encrypted. Only this TV can read it.': '🔒 تُرسل مشفّرة. هذا التلفزيون فقط يستطيع قراءتها.',
    'Long-press': 'الضغط المطوّل',
    'Could not open the stream ({0})':'تعذّر فتح البث ({0})', 'Could not start: {0}': 'تعذّر بدء التشغيل: {0}', 'Playback error: {0}': 'خطأ في التشغيل: {0}'
  };
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function isAr(code) { return /^ar([-_]|$)/i.test(String(code || '')); }
  /* the TV's language: webOS and Samsung report it through their own system APIs (saved, since Samsung's is async) */
  function systemLang() {
    try { if (window.PalmSystem && PalmSystem.locale) return isAr(PalmSystem.locale) ? 'ar' : 'en'; } catch (e) {}
    try { var saved = localStorage.getItem('mdx.sysLang'); if (saved) return saved; } catch (e) {}
    return isAr(navigator.language || (navigator.languages || [])[0]) ? 'ar' : 'en';
  }
  var pref = (Store.settings().lang) || 'auto';
  var lang = pref === 'ar' || pref === 'en' ? pref : systemLang();

  /* Samsung: the TV menu language comes from tizen.systeminfo (asynchronous). If it differs from what we
     started with, remember it and reload once in the right language. */
  try {
    if (typeof tizen !== 'undefined' && tizen.systeminfo) {
      tizen.systeminfo.getPropertyValue('LOCALE', function (l) {
        var sys = isAr(l && l.language) ? 'ar' : 'en';
        var before = null; try { before = localStorage.getItem('mdx.sysLang'); } catch (e) {}
        try { localStorage.setItem('mdx.sysLang', sys); } catch (e) {}
        if ((Store.settings().lang || 'auto') === 'auto' && sys !== lang && before !== sys) location.reload();
      }, function () {});
    }
  } catch (e) {}

  function t(s) {
    var out = (lang === 'ar' && AR[s]) || s;
    for (var i = 1; i < arguments.length; i++) out = out.split('{' + (i - 1) + '}').join(arguments[i]);
    return out;
  }
  /* "3 days" with the right Arabic plural */
  function days(n) {
    if (lang !== 'ar') return n + (n === 1 ? ' day' : ' days');
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومان';
    if (n >= 3 && n <= 10) return n + ' أيام';
    return n + ' يومًا';
  }
  /* "10 episodes" with the right Arabic plural */
  function episodes(n) {
    if (lang !== 'ar') return n + (n === 1 ? ' episode' : ' episodes');
    if (n === 1) return 'حلقة واحدة';
    if (n === 2) return 'حلقتان';
    if (n >= 3 && n <= 10) return n + ' حلقات';
    return n + ' حلقة';
  }
  function month(i) { return (lang === 'ar' ? MONTHS_AR : MONTHS_EN)[i]; }

  var html = document.documentElement;
  html.lang = lang;
  html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  html.className += ' lang-' + lang;
  try { var simSub = document.querySelector('#sim-player .sim-sub'); if (simSub) simSub.textContent = t('Demo playback'); } catch (e) {}

  return { lang: lang, pref: pref, rtl: lang === 'ar', t: t, days: days, episodes: episodes, month: month };
})();
var T = I18N.t;
