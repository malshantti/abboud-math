// شروح الأسئلة (ex) للإنجليزيّة — الصفّ الثالث. تظهر للطفل في صندوق التغذية الراجعة بعد الإجابة (g3/shared/core.js).
// كتبها مساعد ذكاء اصطناعيّ ولم يراجعها معلّم بعد. يُحمَّل بعد content.js وcontent-p2.js.
// الشكل: لكلّ درس قائمة [نصّ السؤال بلا وسوم HTML، الإجابة الصحيحة، الشرح]. أسئلة المراجعة (e5، e9، e14، e18) هي الأسئلة نفسها فتأخذ شرحها من درسها.
// الاختبار tests/g3-explanations.cjs يفشل إن بقي سؤال بلا شرح أو بقي شرح لا يطابق أيّ سؤال.
(function(){const G=window.G3;if(!G)return;
const EX={
 e1w:[
  ["Good morning = ؟","صباح الخير","«Good morning» تحيّة نقولها في الصباح، و«morning» تعني الصباح."],
  ["Good afternoon = ؟","طاب يومك","«Good afternoon» تحيّة نقولها بعد الظهر، و«afternoon» تعني بعد الظهر."],
  ["How are you? — Fine, thanks. = ؟","كيف حالك؟ — بخير، شكرًا.","نسأل عن الحال بـ«How are you?»، ونجيب «Fine» أي بخير، و«thanks» تعني شكرًا."],
  ["What's your name? — My name's Walid. = ؟","ما اسمك؟ — اسمي وليد.","«name» تعني اسم؛ نسأل «What's your name?» ونجيب «My name's» ثمّ نذكر اسمنا."],
  ["How old are you? — I'm nine. = ؟","كم عمرك؟ — عمري تسع سنوات.","«How old» نسأل بها عن العمر، ونجيب بعدد السنين: «I'm nine» أي عمري تسع سنوات."],
  ["Where are you from? — I'm from Bethlehem. = ؟","من أين أنت؟ — أنا من بيت لحم.","«Where» تعني أين، و«from» تعني من؛ فنجيب «I'm from» ونذكر المدينة."]],
 e1l:[
  ["What's your name?","My name's Hamzah.","السؤال عن الاسم «name»، فالجواب يذكر الاسم: «My name's Hamzah». أمّا «I'm 8» فعن العمر."],
  ["How old are you?","I'm 8.","«How old» سؤال عن العمر، فنجيب بعدد السنين: «I'm 8»."],
  ["How are you?","I'm fine.","«How are you?» سؤال عن الحال، فنجيب «I'm fine» أي أنا بخير."],
  ["Where are you from?","I'm from Jerusalem.","«Where … from?» سؤال عن المكان الذي جئنا منه، فنجيب «I'm from» ونذكر المدينة."],
  ["Manar is a girl. ___ name is Manar.","Her","منار بنت، فنقول «Her name» أي اسمها. وللولد نقول «His name»."],
  ["Walid is a boy. ___ 9.","He's","وليد ولد، فنقول «He's» أي He is للولد، و«She's» للبنت."],
  ["Hala is a girl. ___ from Haifa.","She's","هالة بنت، فنقول «She's» أي She is للبنت، و«He's» للولد."]],
 e2w:[
  ["doctor = ؟","طبيب","«doctor» هو الطبيب الذي يعالج المرضى، ونقول: «He's a doctor»."],
  ["nurse = ؟","ممرّض","«nurse» هو الممرّض أو الممرّضة، يساعد الطبيب ويعتني بالمرضى."],
  ["police officer = ؟","شرطيّ","«police officer» هو الشرطيّ الذي يحفظ النظام ويساعد الناس."],
  ["teacher = ؟","معلّم","«teacher» هو المعلّم الذي يعلّمنا في المدرسة."],
  ["dentist = ؟","طبيب أسنان","«dentist» هو طبيب الأسنان؛ نذهب إليه حين تؤلمنا أسناننا."],
  ["farmer = ؟","مزارع","«farmer» هو المزارع الذي يزرع الأرض، مثل أشجار الزيتون."],
  ["driver = ؟","سائق","«driver» هو السائق، من الفعل «drive» أي يقود السيّارة أو الحافلة."],
  ["uncle / aunt = ؟","عمّ / عمّة","«uncle» تعني العمّ أو الخال، و«aunt» تعني العمّة أو الخالة."]],
 e2l:[
  ["What's his job? He's a ___ . (يعالج الأسنان)","dentist","الذي يعالج الأسنان هو «dentist» أي طبيب الأسنان؛ أمّا «farmer» فمزارع و«driver» سائق."],
  ["He drives a bus. He's a ___ .","driver","من يقود «drives» الحافلة هو «driver» أي السائق."],
  ["She works in a school. She's a ___ .","teacher","المعلّمة تعمل في المدرسة «school»، فهي «teacher»."],
  ["Who's he? He's my ___ . (والد أبي)","grandfather","والد أبي هو جدّي، وبالإنجليزيّة «grandfather». أمّا «aunt» فعمّة و«sister» أخت."],
  ["What's her job?","She's a nurse.","السؤال فيه «her» أي عن بنت أو امرأة، فنجيب بـ«She's» لا بـ«He's»."],
  ["three = ؟","3","«three» تعني العدد ثلاثة، ونعدّ: one, two, three."],
  ["He grows olives. He's a ___ .","farmer","من يزرع «grows» الزيتون هو المزارع «farmer»."]],
 e3w:[
  ["apples = ؟","تفّاح","«apples» جمع «apple» أي تفّاحة؛ حرف «s» في آخر الكلمة يعني أكثر من واحدة."],
  ["figs = ؟","تين","«figs» تعني التين، والمفرد «fig» أي حبّة تين واحدة."],
  ["onions = ؟","بصل","«onions» تعني البصل، والمفرد «onion»."],
  ["melon = ؟","شمّام","«melon» تعني الشمّام، وهو فاكهة كبيرة حلوة."],
  ["oranges = ؟","برتقال","«oranges» تعني البرتقال، والمفرد «orange»، وهي أيضًا اسم اللون البرتقاليّ."],
  ["carrots = ؟","جزر","«carrots» تعني الجزر، والمفرد «carrot»."],
  ["tomatoes = ؟","بندورة","«tomatoes» تعني البندورة، والمفرد «tomato»؛ نضيف «es» في الجمع."],
  ["bananas = ؟","موز","«bananas» تعني الموز، والمفرد «banana»."],
  ["grapes = ؟","عنب","«grapes» تعني العنب، والمفرد «grape» أي حبّة عنب."],
  ["potatoes = ؟","بطاطا","«potatoes» تعني البطاطا، والمفرد «potato»؛ نضيف «es» في الجمع مثل «tomatoes»."]],
 e3l:[
  ["What is it?","bananas","في الصورة موز، وبالإنجليزيّة «bananas»؛ أمّا «grapes» فعنب و«figs» تين."],
  ["What is it?","carrots","في الصورة جزر، وبالإنجليزيّة «carrots»؛ أمّا «onions» فبصل و«potatoes» بطاطا."],
  ["What is it?","tomatoes","في الصورة بندورة، وبالإنجليزيّة «tomatoes»؛ أمّا «apples» فتفّاح و«oranges» برتقال."],
  ["I'd like figs, please. — ___","Here you are.","حين يطلب أحد شيئًا بقوله «I'd like …, please» نعطيه ونقول «Here you are» أي تفضّل."],
  ["That's 10 ___ .","dinars","بعد السعر نذكر نوع النقود: «dinars» أي دنانير. أمّا «apples» و«teachers» فليست نقودًا."],
  ["I ___ like carrots. (لا أحبّ)","don't","للنفي نضع «don't» قبل الفعل: «I don't like carrots» أي لا أحبّ الجزر."],
  ["What is it?","grapes","في الصورة عنب، وبالإنجليزيّة «grapes»؛ أمّا «melon» فشمّام و«bananas» موز."]],
 e4w:[
  ["tiger = ؟","نمر","«tiger» هو النمر، لونه برتقاليّ وعليه خطوط سوداء."],
  ["fox = ؟","ثعلب","«fox» هو الثعلب، حيوان ذيله طويل كثيف."],
  ["giraffe = ؟","زرافة","«giraffe» هي الزرافة، ولها رقبة طويلة جدًّا."],
  ["elephant = ؟","فيل","«elephant» هو الفيل، حيوان كبير رماديّ له خرطوم."],
  ["snake = ؟","أفعى","«snake» هي الأفعى، وليس لها أرجل: «It has no legs»."],
  ["monkey = ؟","قرد","«monkey» هو القرد، يحبّ التسلّق على الأشجار."],
  ["grey / brown / orange = ؟","رماديّ / بنّيّ / برتقاليّ","هذه أسماء ألوان: «grey» رماديّ مثل الفيل، و«brown» بنّيّ، و«orange» برتقاليّ مثل النمر."],
  ["It has no legs. = ؟","ليس له أرجل.","«legs» تعني أرجل، و«no» تعني لا يوجد؛ فـ«It has no legs» تعني ليس له أرجل."]],
 e4l:[
  ["It has no legs. It's a ___ .","snake","الأفعى «snake» تزحف وليس لها أرجل، أمّا القرد والنمر فلهما أرجل."],
  ["It's big and grey. It's an ___ .","elephant","الفيل كبير ورماديّ «big and grey». ونقول «an» لا «a» لأنّ «elephant» تبدأ بصوت متحرّك، مثل «a, e, i, o, u»."],
  ["It has a long neck. It's a ___ .","giraffe","«a long neck» تعني رقبة طويلة، والزرافة «giraffe» صاحبة الرقبة الطويلة."],
  ["What is it?","monkey","في الصورة قرد، وبالإنجليزيّة «monkey»؛ أمّا «tiger» فنمر و«giraffe» زرافة."],
  ["What is it?","fox","في الصورة ثعلب، وبالإنجليزيّة «fox»؛ أمّا «elephant» ففيل و«snake» أفعى."],
  ["seven = ؟","7","«seven» تعني العدد سبعة، ونعدّ: five, six, seven."],
  ["The tiger is ___ and black.","orange","النمر لونه برتقاليّ «orange» وعليه خطوط سوداء «black»."]],
 e6w:[
  ["head = ؟","رأس","«head» تعني الرأس، ونقول: «My head hurts» أي رأسي يؤلمني."],
  ["stomach = ؟","معدة","«stomach» تعني المعدة أو البطن، ونقول: «My stomach hurts»."],
  ["back = ؟","ظهر","«back» تعني الظهر، ونقول: «My back hurts» أي ظهري يؤلمني."],
  ["foot / feet = ؟","قدم / أقدام","«foot» قدم واحدة، و«feet» جمعها أي أقدام؛ لا نقول «foots»."],
  ["tooth / teeth = ؟","سنّ / أسنان","«tooth» سنّ واحدة، و«teeth» جمعها أي أسنان؛ لا نقول «tooths»."],
  ["What's the matter? = ؟","ما بك؟","نسأل «What's the matter?» حين نرى أحدًا متعبًا، ومعناها: ما بك؟"],
  ["My head hurts. = ؟","رأسي يؤلمني.","«hurts» تعني يؤلم، و«My head» تعني رأسي؛ فالجملة تعني رأسي يؤلمني."],
  ["Go to the doctor. / Have a rest. / Take this medicine. = ؟","اذهب إلى الطبيب. / خذ قسطًا من الراحة. / خذ هذا الدواء.","هذه نصائح للمريض: «doctor» طبيب، و«rest» راحة، و«medicine» دواء."]],
 e6l:[
  ["My teeth hurt. — Go to the ___ .","dentist","حين تؤلمنا الأسنان «teeth» نذهب إلى طبيب الأسنان «dentist»."],
  ["What's the matter?","My head hurts.","«What's the matter?» تعني ما بك؟ فنجيب بما يؤلمنا: «My head hurts»."],
  ["one tooth, two ___","teeth","جمع «tooth» هو «teeth»؛ هذه الكلمة لا نضيف لها «s» بل تتغيّر «oo» إلى «ee»."],
  ["one foot, two ___","feet","جمع «foot» هو «feet»؛ تتغيّر «oo» إلى «ee» ولا نضيف «s»."],
  ["I feel tired. — Go to ___ .","bed","«tired» تعني متعب، والمتعب يحتاج إلى النوم: «Go to bed»."],
  ["Take this ___ .","medicine","«Take this medicine» تعني خذ هذا الدواء؛ نأخذ الدواء حين نمرض."],
  ["معدة = ?","stomach","المعدة بالإنجليزيّة «stomach»؛ أمّا «back» فظهر و«head» رأس."]],
 e7w:[
  ["I get up. = ؟","أستيقظ.","«I get up» تعني أستيقظ وأقوم من السرير، ونفعل ذلك في الصباح."],
  ["I go to school. = ؟","أذهب إلى المدرسة.","«go to» تعني أذهب إلى، و«school» تعني المدرسة."],
  ["I watch cartoons. = ؟","أشاهد الرسوم المتحرّكة.","«watch» تعني أشاهد، و«cartoons» تعني الرسوم المتحرّكة."],
  ["I play computer games. = ؟","ألعب ألعاب الحاسوب.","«play» تعني ألعب، و«computer games» تعني ألعاب الحاسوب."],
  ["I do homework. = ؟","أكتب الواجب.","«homework» تعني الواجب البيتيّ، و«I do homework» تعني أكتب واجبي."],
  ["I go to bed. = ؟","أذهب إلى النوم.","«bed» تعني السرير؛ فـ«I go to bed» تعني أذهب إلى النوم."],
  ["in the morning / afternoon / evening / at night = ؟","في الصباح / بعد الظهر / المساء / في الليل","«morning» صباح، و«afternoon» بعد الظهر، و«evening» مساء، ونقول «at night» في الليل."]],
 e7l:[
  ["When do you get up?","In the morning.","«When» سؤال عن الوقت، فنجيب بوقت: «In the morning». أمّا «At the zoo» فمكان."],
  ["I go to ___ at night.","bed","في الليل «at night» نذهب إلى النوم: «I go to bed»."],
  ["أكتب الواجب = ?","I do homework.","«homework» تعني الواجب، فـ«I do homework» تعني أكتب الواجب."],
  ["What do you do in the afternoon?","I play computer games.","السؤال عمّا نفعل، فنجيب بعمل: «I play computer games». أمّا «My head hurts» فعن الألم."],
  ["in the ___ (المساء)","evening","المساء بالإنجليزيّة «evening»؛ أمّا «morning» فالصباح و«night» الليل."],
  ["I ___ cartoons.","watch","نحن نشاهد الرسوم المتحرّكة، والمشاهدة بالإنجليزيّة «watch»: «I watch cartoons»."],
  ["I go to school in the ___ .","morning","نذهب إلى المدرسة في الصباح «in the morning»، لا في الليل ولا في المساء."]],
 e8w:[
  ["sunny = ؟","مشمس","«sunny» من «sun» أي الشمس، فـ«It's sunny» تعني الجوّ مشمس."],
  ["rainy = ؟","ماطر","«rainy» من «rain» أي المطر، فـ«It's rainy» تعني الجوّ ماطر."],
  ["windy = ؟","عاصف","«windy» من «wind» أي الريح، فـ«It's windy» تعني الجوّ عاصف."],
  ["cloudy = ؟","غائم","«cloudy» من «cloud» أي الغيمة، فـ«It's cloudy» تعني الجوّ غائم."],
  ["hot / cold = ؟","حارّ / بارد","«hot» تعني حارّ مثل أيّام الصيف، و«cold» تعني بارد مثل أيّام الشتاء."],
  ["beach = ؟","شاطئ","«beach» هو الشاطئ عند البحر، نلعب فيه بالرمل."],
  ["park = ؟","حديقة عامّة","«park» هي الحديقة العامّة التي يلعب فيها الناس ويتنزّهون."],
  ["swimming pool = ؟","بركة سباحة","«swimming» تعني السباحة، و«pool» تعني بركة؛ فـ«swimming pool» بركة سباحة."],
  ["playground = ؟","ساحة لعب","«playground» فيها «play» أي يلعب، و«ground» أي أرض؛ فهي ساحة اللعب."],
  ["zoo = ؟","حديقة الحيوان","«zoo» هي حديقة الحيوان، نرى فيها النمر والفيل والزرافة."],
  ["river = ؟","نهر","«river» تعني النهر، وماؤه يجري بين ضفّتين."]],
 e8l:[
  ["What's the weather?","It's sunny.","في الصورة شمس ساطعة «sun»، فنقول «It's sunny» أي الجوّ مشمس."],
  ["What's the weather?","It's rainy.","في الصورة مطر «rain»، فنقول «It's rainy» أي الجوّ ماطر."],
  ["What's the weather?","cloudy","في الصورة غيوم «clouds»، فالجوّ غائم «cloudy»."],
  ["Where are they?","at the beach","في الصورة بحر ورمل، فهم على الشاطئ «at the beach»."],
  ["ماطر = ?","rainy","ماطر بالإنجليزيّة «rainy» من «rain» أي المطر؛ أمّا «windy» فعاصف و«cold» بارد."],
  ["It's hot. Let's go to the ___ .","swimming pool","في الجوّ الحارّ «hot» نذهب لنسبح في بركة السباحة «swimming pool»."],
  ["They are ___ the park.","at","نضع «at» قبل المكان: «at the park» و«at the beach» و«at the zoo»."]],
 e10w:[
  ["Sunday = ؟","الأحد","«Sunday» يوم الأحد. وأسماء الأيّام بالإنجليزيّة تبدأ دائمًا بحرف كبير."],
  ["Monday = ؟","الاثنين","«Monday» يوم الاثنين، ويأتي بعد «Sunday»."],
  ["Tuesday = ؟","الثلاثاء","«Tuesday» يوم الثلاثاء، ويأتي بعد «Monday»."],
  ["Wednesday = ؟","الأربعاء","«Wednesday» يوم الأربعاء، ويأتي بعد «Tuesday»."],
  ["Thursday = ؟","الخميس","«Thursday» يوم الخميس، ويأتي بعد «Wednesday»."],
  ["Friday = ؟","الجمعة","«Friday» يوم الجمعة، ويأتي بعد «Thursday»."],
  ["Saturday = ؟","السبت","«Saturday» يوم السبت، ويأتي بعد «Friday»."],
  ["breakfast / lunch / dinner = ؟","الفطور / الغداء / العشاء","وجبات اليوم: «breakfast» الفطور في الصباح، و«lunch» الغداء، و«dinner» العشاء في المساء."],
  ["What's the time? — It's six o'clock. = ؟","كم الساعة؟ — إنّها السادسة.","«What's the time?» سؤال عن الساعة، و«six o'clock» تعني الساعة السادسة تمامًا."],
  ["When do you go to school? — At seven o'clock. = ؟","متى تذهب إلى المدرسة؟ — في الساعة السابعة.","«When» تعني متى، فنجيب بساعة: «At seven o'clock» أي في الساعة السابعة."]],
 e10l:[
  ["What day is it? (الأحد)","It's Sunday.","الأحد بالإنجليزيّة «Sunday»، ونجيب عن اليوم بـ«It's» ثمّ اسم اليوم."],
  ["What's the time? (6:00)","It's six o'clock.","السؤال عن الساعة، فنجيب بالساعة: السادسة تمامًا تُقال «six o'clock»."],
  ["When do you go to school?","At seven o'clock.","«When» تعني متى، فالجواب وقت: «At seven o'clock»."],
  ["Sunday, Monday, ___","Tuesday","ترتيب الأيّام: «Sunday» ثمّ «Monday» ثمّ «Tuesday»، أي الأحد ثمّ الاثنين ثمّ الثلاثاء."],
  ["Wednesday, ___ , Friday","Thursday","بين الأربعاء «Wednesday» والجمعة «Friday» يأتي الخميس «Thursday»."],
  ["We eat ___ in the morning.","breakfast","وجبة الصباح هي الفطور «breakfast»؛ أمّا «lunch» فالغداء و«dinner» العشاء."],
  ["twelve = ؟","12","«twelve» تعني العدد اثني عشر، ويأتي بعد «eleven» أي أحد عشر."],
  ["Let's ___ football.","play","مع الرياضة والألعاب نستعمل «play»: «play football» أي نلعب كرة القدم."]],
 e11w:[
  ["swings = ؟","أراجيح","«swings» تعني الأراجيح، نتأرجح عليها إلى الأمام والخلف."],
  ["roundabout = ؟","دوّارة","«roundabout» لعبة تدور بنا، وفيها كلمة «round» أي حول."],
  ["slide = ؟","زحليقة","«slide» هي الزحليقة، نصعد إليها ثمّ ننزلق إلى أسفل."],
  ["sandpit = ؟","حفرة الرمل","«sand» تعني رمل، و«pit» تعني حفرة؛ فـ«sandpit» حفرة الرمل."],
  ["seesaw = ؟","الميزان (السيسو)","«seesaw» لعبة الميزان، يجلس عليها طفلان فيصعد أحدهما وينزل الآخر."],
  ["climbing frame = ؟","هيكل التسلّق","«climbing» من «climb» أي يتسلّق، و«frame» تعني هيكل؛ فهو هيكل التسلّق."],
  ["up / down / round = ؟","أعلى / أسفل / حول","«up» إلى أعلى، و«down» إلى أسفل، و«round» حول الشيء."],
  ["over / under = ؟","فوق / تحت","«over» فوق الشيء، و«under» تحت الشيء."],
  ["Let's go on the swings. = ؟","هيّا نركب الأراجيح.","«Let's» تعني هيّا بنا، و«go on the swings» تعني نركب الأراجيح."]],
 e11l:[
  ["He likes the ___ . (زحليقة)","slide","الزحليقة بالإنجليزيّة «slide»؛ أمّا «swings» فأراجيح و«seesaw» لعبة الميزان."],
  ["Let's go ___ the swings.","on","نجلس على الأرجوحة ونركبها، فنقول «on the swings»."],
  ["Let's go ___ the sandpit.","in","نلعب داخل حفرة الرمل، فنقول «in the sandpit»."],
  ["Bilal and Walid ___ the seesaw.","like","«Bilal and Walid» اثنان، أي «they»، فنكتب الفعل دون «s»: «like»."],
  ["She ___ the roundabout.","likes","مع «She» و«He» نضيف «s» إلى الفعل: «She likes»."],
  ["أعلى = ?","up","أعلى بالإنجليزيّة «up»، وعكسها «down» أي أسفل."],
  ["تحت = ?","under","تحت بالإنجليزيّة «under»، وعكسها «over» أي فوق."],
  ["climbing ___","frame","اسم اللعبة «climbing frame» أي هيكل التسلّق."]],
 e12w:[
  ["dance dabka = ؟","نرقص الدبكة","«dance» تعني نرقص، و«dabka» هي الدبكة."],
  ["draw pictures = ؟","نرسم صورًا","«draw» تعني نرسم، و«pictures» تعني صورًا."],
  ["play music = ؟","نعزف الموسيقى","«play music» تعني نعزف الموسيقى؛ فكلمة «play» تأتي مع الموسيقى ومع الألعاب."],
  ["paint = ؟","نلوّن","«paint» تعني نلوّن بالألوان والفرشاة."],
  ["act in a play = ؟","نمثّل في مسرحيّة","«act» تعني نمثّل، و«a play» تعني مسرحيّة."],
  ["show our work = ؟","نعرض أعمالنا","«show» تعني نعرض، و«our work» تعني أعمالنا."],
  ["What do you do at the Open Day? = ؟","ماذا تفعلون في اليوم المفتوح؟","«What do you do» سؤال عمّا نفعل، و«Open Day» تعني اليوم المفتوح."],
  ["We dance dabka. = ؟","نحن نرقص الدبكة.","«We» تعني نحن، فـ«We dance dabka» تعني نحن نرقص الدبكة."]],
 e12l:[
  ["What do you do at the Open Day?","We play music.","السؤال عمّا نفعل، فنجيب بنشاط يبدأ بـ«We»: «We play music»."],
  ["dance ___","dabka","نرقص الدبكة: «dance dabka»."],
  ["act in a ___","play","نمثّل في مسرحيّة: «act in a play»، و«play» هنا تعني مسرحيّة."],
  ["show our ___","work","نعرض أعمالنا: «show our work»."],
  ["draw ___","pictures","نرسم صورًا: «draw pictures»."],
  ["play ___","music","نعزف الموسيقى: «play music»."],
  ["نلوّن = ?","paint","نلوّن بالإنجليزيّة «paint»؛ أمّا «draw» فنرسم و«dance» نرقص."],
  ["At the Open Day ___ dance dabka.","we","الفعل «dance» دون «s» يأتي مع «we»؛ أمّا مع «he» و«she» فنقول «dances»."]],
 e13w:[
  ["scarf = ؟","وشاح","«scarf» تعني الوشاح، نلفّه حول الرقبة في البرد."],
  ["jacket = ؟","سترة","«jacket» تعني السترة، نلبسها فوق القميص."],
  ["trousers = ؟","بنطال","«trousers» تعني البنطال، وتُكتب دائمًا بحرف «s» في آخرها."],
  ["trainers = ؟","حذاء رياضيّ","«trainers» حذاء رياضيّ، نلبسه للجري والرياضة."],
  ["tracksuit = ؟","بدلة رياضيّة","«tracksuit» بدلة رياضيّة، نلبسها في حصّة الرياضة."],
  ["slippers = ؟","خفّ (شبشب)","«slippers» تعني الخفّ (الشبشب)، نلبسه في البيت."],
  ["shirt / dress / shoes = ؟","قميص / فستان / حذاء","«shirt» قميص، و«dress» فستان، و«shoes» حذاء."],
  ["purple / pink = ؟","بنفسجيّ / زهريّ","«purple» اللون البنفسجيّ، و«pink» اللون الزهريّ."],
  ["I'm wearing a tracksuit. = ؟","أنا أرتدي بدلة رياضيّة.","«I'm wearing» تعني أنا أرتدي الآن، و«tracksuit» بدلة رياضيّة."],
  ["She's going to the zoo. = ؟","إنّها ذاهبة إلى حديقة الحيوان.","«She's going to» تعني هي ذاهبة إلى، و«the zoo» حديقة الحيوان."]],
 e13l:[
  ["What are you wearing?","I'm wearing a tracksuit.","السؤال عن الملابس «wearing»، فنجيب بـ«I'm wearing» ثمّ اسم اللباس."],
  ["Walid is going to school. He's wearing trousers, a shirt, a jacket and ___ .","shoes","إلى المدرسة نلبس الحذاء «shoes»؛ أمّا الخفّ «slippers» فللبيت، و«a dress» فستان."],
  ["She's wearing a ___ and shoes.","dress","«dress» فستان نلبسه؛ أمّا «seesaw» و«kite» فليستا ملابس."],
  ["He's ___ slippers.","wearing","مع الملابس نستعمل «wearing»: «He's wearing slippers» أي يرتدي خفًّا."],
  ["بنفسجيّ = ?","purple","البنفسجيّ بالإنجليزيّة «purple»؛ أمّا «pink» فزهريّ و«grey» رماديّ."],
  ["وشاح = ?","scarf","الوشاح بالإنجليزيّة «scarf»؛ أمّا «jacket» فسترة و«shirt» قميص."],
  ["Hala is going ___ the zoo.","to","بعد «going» نضع «to» قبل المكان الذي نذهب إليه: «going to the zoo»."],
  ["حذاء رياضيّ = ?","trainers","الحذاء الرياضيّ «trainers»؛ أمّا «slippers» فخفّ و«trousers» بنطال."]],
 e15w:[
  ["run = ؟","يركض","«run» تعني يركض، ومنها «running»: «He's running»."],
  ["jump = ؟","يقفز","«jump» تعني يقفز، ومنها «jumping»: «They're jumping»."],
  ["fly a kite = ؟","يطيّر طائرة ورقيّة","«fly» تعني يطيّر، و«kite» تعني طائرة ورقيّة."],
  ["play the drums = ؟","يعزف على الطبل","«play the drums» تعني يعزف على الطبل، و«drums» تعني طبول."],
  ["listen to music = ؟","يستمع إلى الموسيقى","«listen to» تعني يستمع إلى، و«music» تعني موسيقى."],
  ["play computer games = ؟","يلعب ألعاب الحاسوب","«play» تعني يلعب، و«computer games» تعني ألعاب الحاسوب."],
  ["What's he doing? — He's running. = ؟","ماذا يفعل؟ — إنّه يركض.","«What's he doing?» سؤال عمّا يفعله الآن، ونجيب بفعل ينتهي بـ«ing»: «He's running»."],
  ["What are they doing? — They're listening to music. = ؟","ماذا يفعلون؟ — إنّهم يستمعون إلى الموسيقى.","«they» تعني هم، فنجيب بـ«They're» وفعل ينتهي بـ«ing»: «They're listening to music»."]],
 e15l:[
  ["What's he doing?","He's running.","السؤال عن عمل يحدث الآن، فنجيب بـ«He's» وفعل ينتهي بـ«ing»: «He's running»."],
  ["What are they doing?","They're jumping.","السؤال عن عمل يحدث الآن، فالجواب «They're jumping». أمّا «They're eight» فعن العمر."],
  ["We fly a ___ .","kite","الشيء الذي نطيّره «fly» هو الطائرة الورقيّة «kite»."],
  ["I play the ___ .","drums","نعزف على الطبل: «play the drums»."],
  ["I listen ___ music.","to","بعد «listen» نضع «to»: «listen to music» أي أستمع إلى الموسيقى."],
  ["Hamzah – jump: He ___ .","jumps","مع «He» في المضارع البسيط نضيف «s» إلى الفعل: «He jumps» أي يقفز."],
  ["She's ___ computer games.","playing","بعد «She's» نستعمل الفعل مع «ing»: «She's playing»."],
  ["يقفز = ?","jump","يقفز بالإنجليزيّة «jump»؛ أمّا «run» فيركض و«fly» يطيّر."]],
 e16w:[
  ["Palestine = ؟","فلسطين","«Palestine» تعني فلسطين، بلدنا."],
  ["Britain = ؟","بريطانيا","«Britain» تعني بريطانيا، وعاصمتها لندن «London»."],
  ["Jordan = ؟","الأردن","«Jordan» تعني الأردن، البلد الواقع شرق فلسطين."],
  ["Egypt = ؟","مصر","«Egypt» تعني مصر، وهي بلد عربيّ جار لفلسطين."],
  ["the United States = ؟","الولايات المتّحدة","«the United States» تعني الولايات المتّحدة، و«united» تعني متّحدة."],
  ["Australia = ؟","أستراليا","«Australia» تعني أستراليا، وهي بلد بعيد جدًّا عن فلسطين."],
  ["capital / city = ؟","عاصمة / مدينة","«city» تعني مدينة، و«capital» تعني العاصمة، وهي أهمّ مدينة في البلد."],
  ["Palestinian / British = ؟","فلسطينيّ / بريطانيّ","من اسم البلد نصنع كلمة تقول من أين الشخص: «Palestine» تصبح «Palestinian»، و«Britain» تصبح «British»."],
  ["Arabic / English = ؟","العربيّة / الإنجليزيّة","«Arabic» اللغة العربيّة، و«English» اللغة الإنجليزيّة."],
  ["Where's Anna from? — She's from Britain. = ؟","من أين آنا؟ — إنّها من بريطانيا.","«Where … from?» سؤال عن البلد، فنجيب بـ«She's from» ثمّ اسم البلد."],
  ["Where does she live? — She lives in London. = ؟","أين تسكن؟ — تسكن في لندن.","«live» تعني يسكن؛ فـ«She lives in London» تعني تسكن في لندن."]],
 e16l:[
  ["Where's Anna from?","She's from Britain.","السؤال «Where … from?» عن البلد، فنجيب «She's from Britain»."],
  ["Where does Anna live?","She lives in London.","«live» تعني تسكن، وآنا من بريطانيا وتسكن في لندن «London»."],
  ["Is Anna Palestinian?","No, she's British.","آنا من بريطانيا، فهي «British» لا «Palestinian»، لذلك نجيب بـ«No»."],
  ["Nour is ___ .","Palestinian","نور من فلسطين، فنقول «Palestinian». أمّا «London» فاسم مدينة."],
  ["Nour lives in ___ .","Bethlehem","نور من فلسطين «Nour is Palestinian»، و«Bethlehem» (بيت لحم) وحدها مدينة في فلسطين؛ «London» مدينة في بريطانيا، و«Britain» بلد لا مدينة."],
  ["مصر = ?","Egypt","مصر بالإنجليزيّة «Egypt»؛ أمّا «Jordan» فالأردن و«Britain» بريطانيا."],
  ["In Palestine we speak ___ .","Arabic","نتكلّم في فلسطين اللغة العربيّة «Arabic». أمّا «British» فتعني بريطانيّ و«London» مدينة."],
  ["عاصمة = ?","capital","العاصمة بالإنجليزيّة «capital»؛ أمّا «city» فمدينة و«country» بلد."]],
 e17w:[
  ["football = ؟","كرة القدم","«football» كرة القدم، فيها «foot» أي قدم و«ball» أي كرة."],
  ["basketball = ؟","كرة السلّة","«basketball» كرة السلّة، و«basket» تعني سلّة."],
  ["volleyball = ؟","الكرة الطائرة","«volleyball» الكرة الطائرة، نضرب فيها الكرة بأيدينا فوق الشبكة."],
  ["table tennis = ؟","كرة الطاولة","«table tennis» كرة الطاولة، و«table» تعني طاولة."],
  ["swimming = ؟","السباحة","«swimming» السباحة، من «swim» أي يسبح."],
  ["What's your favourite sport? — My favourite sport is football. = ؟","ما رياضتك المفضّلة؟ — رياضتي المفضّلة كرة القدم.","«favourite» تعني المفضّل، و«sport» تعني رياضة."],
  ["Do you like basketball? — Yes. / No. = ؟","هل تحبّ كرة السلّة؟ — نعم. / لا.","نسأل بـ«Do you like …?» ونجيب بـ«Yes» أي نعم، أو «No» أي لا."],
  ["It's fun / boring / easy / difficult / great. = ؟","إنّها ممتعة / مملّة / سهلة / صعبة / رائعة.","كلمات نصف بها الرياضة: «fun» ممتعة، و«boring» مملّة، و«easy» سهلة، و«difficult» صعبة، و«great» رائعة."]],
 e17l:[
  ["What's your favourite sport?","My favourite sport is volleyball.","السؤال عن الرياضة المفضّلة، فالجواب يذكر رياضة: «My favourite sport is volleyball»."],
  ["Do you like basketball?","Yes, I do.","نجيب عن «Do you like …?» بـ«Yes, I do» أو «No, I don't»."],
  ["My favourite ___ is blue.","colour","«blue» أزرق وهو لون، فنقول «My favourite colour»."],
  ["My favourite food is ___ .","ice cream","«food» تعني طعام، و«ice cream» البوظة طعام؛ أمّا «volleyball» فرياضة و«London» مدينة."],
  ["ممتعة = ?","fun","ممتعة بالإنجليزيّة «fun»، وعكسها «boring» أي مملّة."],
  ["صعبة = ?","difficult","صعبة بالإنجليزيّة «difficult»، وعكسها «easy» أي سهلة."],
  ["table ___","tennis","اسم الرياضة «table tennis» أي كرة الطاولة."],
  ["My favourite animal is a ___ .","lion","«animal» تعني حيوان، و«lion» الأسد حيوان؛ أمّا «seesaw» و«kite» فألعاب."]]};
// نضع الشرح على كلّ سؤال يطابق نصّه وإجابته، وعلى «سؤال سريع» في خطوات الدرس. ما لا يطابق شيئًا يُسجَّل في G.exOrphans.
const txt=s=>String(s==null?'':s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const orphans=[];
G.units.forEach(u=>u.les.forEach(l=>{const list=EX[l.id];if(!list)return;delete EX[l.id];const m=new Map();
 list.forEach(e=>{const k=e[0]+'\n'+e[1];if(m.has(k))orphans.push(l.id+': مكرّر: '+e[0]);m.set(k,{ex:e[2],used:false})});
 (l.qs||[]).concat(l.steps.filter(s=>s.ck).map(s=>s.ck)).forEach(q=>{const e=m.get(txt(q.q)+'\n'+txt(q.o[q.a]));if(e){q.ex=e.ex;e.used=true}});
 m.forEach((e,k)=>{if(!e.used)orphans.push(l.id+': '+k.replace('\n',' → '))})}));
Object.keys(EX).forEach(id=>orphans.push(id+': درس غير موجود'));
G.exOrphans=orphans;
})();

// ———— الأساسيّات: شرح قصير لكلّ بطاقة (I3، كتبه الذكاء الاصطناعيّ ولم يراجعه معلّم) ————
// المفتاح وجه البطاقة كما هو (c[0]). g3.js يعرض b.ex[c[0]] في اختبار «اختبر نفسك». tests/g3-basics-explanations.cjs يفشل إن نقص شرح أو بقي مفتاح بلا بطاقة.
(function(){
'use strict';
const G=window.G3,BX={
 jobs:{
  "doctor":"«doctor» هو الطبيب: يفحص المرضى ويعالجهم.",
  "nurse":"«nurse» هو الممرّض: يساعد الطبيب ويعتني بالمرضى.",
  "police officer":"«police officer» هو الشرطيّ: يحفظ الأمن وينظّم السير.",
  "teacher":"«teacher» هو المعلّم الذي يعلّمنا في المدرسة.",
  "dentist":"«dentist» طبيب يعالج الأسنان، أمّا «doctor» فالطبيب عامّةً.",
  "farmer":"«farmer» هو المزارع الذي يعمل في المزرعة «farm».",
  "driver":"«driver» هو السائق، من الفعل «drive» أي يقود السيّارة.",
  "uncle / aunt":"«uncle» رجل من أقارب العائلة مثل العمّ، و«aunt» امرأة منهم مثل العمّة."
 },
 food:{
  "apples":"«apples» جمع «apple» أي تفّاحة؛ الحرف «s» في آخرها يدلّ على الجمع.",
  "figs":"«figs» جمع «fig» أي تينة؛ الحرف «s» في آخرها يدلّ على الجمع.",
  "onions":"«onions» جمع «onion» أي بصلة، ونطبخ البصل مع الطعام.",
  "melon":"«melon» هو الشمّام، فاكهة صيفيّة حلوة.",
  "oranges":"«oranges» جمع «orange» أي برتقالة، و«orange» اسم اللون البرتقاليّ أيضًا.",
  "carrots":"«carrots» جمع «carrot» أي جزرة، خضار برتقاليّة طويلة.",
  "tomatoes":"«tomatoes» جمع «tomato» أي حبّة بندورة؛ نزيد «es» في الجمع.",
  "bananas":"«bananas» جمع «banana» أي موزة صفراء.",
  "grapes":"«grapes» جمع «grape» أي حبّة عنب، وينمو العنب في عناقيد.",
  "potatoes":"«potatoes» جمع «potato» أي حبّة بطاطا؛ نزيد «es» في الجمع."
 },
 animals:{
  "tiger":"«tiger» هو النمر، حيوان مفترس جلده مخطّط بخطوط سوداء.",
  "fox":"«fox» هو الثعلب، حيوان يشبه الكلب الصغير وله ذيل كثيف.",
  "giraffe":"«giraffe» هي الزرافة، أطول الحيوانات رقبةً.",
  "elephant":"«elephant» هو الفيل، حيوان ضخم له خرطوم طويل.",
  "snake":"«snake» هي الأفعى، تزحف على الأرض لأنّها بلا أرجل.",
  "monkey":"«monkey» هو القرد، يتسلّق الأشجار بيديه ورجليه."
 },
 weather:{
  "sunny":"«sunny» من «sun» أي الشمس؛ فالجوّ المشمس تظهر فيه الشمس.",
  "rainy":"«rainy» من «rain» أي المطر؛ فالجوّ الماطر ينزل فيه المطر.",
  "windy":"«windy» من «wind» أي الريح؛ فالجوّ العاصف تهبّ فيه رياح قويّة.",
  "cloudy":"«cloudy» من «cloud» أي الغيمة؛ فالجوّ الغائم تملؤه الغيوم.",
  "hot / cold":"«hot» للجوّ الحارّ في الصيف، و«cold» للجوّ البارد في الشتاء."
 },
 nums:{
  "one":"«one» أوّل الأعداد بالإنجليزيّة، وهو العدد واحد.",
  "two":"نعدّ: «one, two»، فـ«two» هو العدد اثنان.",
  "three":"نعدّ: «one, two, three»، فـ«three» هو العدد ثلاثة.",
  "four":"نعدّ: «two, three, four»، فـ«four» هو العدد أربعة.",
  "five":"نعدّ: «three, four, five»، فـ«five» هو العدد خمسة.",
  "six":"نعدّ: «four, five, six»، فـ«six» هو العدد ستّة.",
  "seven":"نعدّ: «five, six, seven»، فـ«seven» هو العدد سبعة.",
  "eight":"نعدّ: «six, seven, eight»، فـ«eight» هو العدد ثمانية.",
  "nine":"نعدّ: «seven, eight, nine»، فـ«nine» هو العدد تسعة.",
  "ten":"نعدّ: «eight, nine, ten»، فـ«ten» هو العدد عشرة."
 },
 days:{
  "Sunday":"«Sunday» يأتي بعد «Saturday» أي السبت، فهو يوم الأحد.",
  "Monday":"«Monday» يأتي بعد «Sunday» أي الأحد، فهو يوم الاثنين.",
  "Tuesday":"«Tuesday» يأتي بعد «Monday» أي الاثنين، فهو يوم الثلاثاء.",
  "Wednesday":"«Wednesday» يأتي بعد «Tuesday» أي الثلاثاء، فهو يوم الأربعاء.",
  "Thursday":"«Thursday» يأتي بعد «Wednesday» أي الأربعاء، فهو يوم الخميس.",
  "Friday":"«Friday» يأتي بعد «Thursday» أي الخميس، فهو يوم الجمعة.",
  "Saturday":"«Saturday» يأتي بعد «Friday» أي الجمعة، فهو يوم السبت."
 },
 clothes:{
  "scarf":"«scarf» هو الوشاح، نلفّه حول الرقبة في البرد.",
  "jacket":"«jacket» هي السترة، نلبسها فوق القميص.",
  "trousers":"«trousers» هو البنطال، نلبسه على الرجلين، وتنتهي الكلمة دائمًا بـ«s».",
  "trainers":"«trainers» حذاء رياضيّ نلبسه للجري واللعب.",
  "tracksuit":"«tracksuit» بدلة رياضيّة: سترة وبنطال نلبسهما للرياضة.",
  "slippers":"«slippers» هو الخفّ (الشبشب)، نلبسه في البيت."
 },
 countries:{
  "Palestine":"«Palestine» هي فلسطين، وطننا.",
  "Britain":"«Britain» هي بريطانيا، بلد يتكلّم أهله الإنجليزيّة.",
  "Jordan":"«Jordan» هو الأردن، ونهر الأردن بالإنجليزيّة «the Jordan River».",
  "Egypt":"«Egypt» هي مصر، ويجري فيها نهر النيل «the Nile».",
  "the United States":"«the United States» هي الولايات المتّحدة: «United» متّحدة و«States» ولايات.",
  "Australia":"«Australia» هي أستراليا، بلد بعيد يعيش فيه الكنغر."
 }
};
G.basics.forEach(b=>{if(BX[b.id])b.ex=Object.assign({},b.ex||{},BX[b.id])});
window.G3_BASICS_EX=BX;
})();
