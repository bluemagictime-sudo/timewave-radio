# 月の情報。0 = 季節を問わない
# ニュース・カルチャーは data の並び順どおり
NEWS_M={1990:[1,4,6,1,11,12,10],1991:[1,6,4,4,5,11,12],1992:[3,5,7,9,6,3,4],1993:[5,6,7,8,8,8,12],
 1994:[2,9,7,10,9,10,6],1995:[1,3,4,7,4,9,11],1996:[2,1,7,2,7,4,12],1997:[4,11,11,10,12,1,8],
 1998:[2,6,4,8,10,7,10],1999:[2,9,3,9,9,12,6],2000:[7,7,9,9,8,4,12]}
CULT_M={1990:[1,11,0,12,0],1991:[1,7,5,12,0],1992:[12,3,7,0,0],1993:[12,0,10,4,0],1994:[12,12,0,0,0],
 1995:[12,7,10,0,7],1996:[2,11,12,4,10],1997:[7,12,4,0,10],1998:[12,2,7,0,7],1999:[3,12,0,3,7],2000:[3,12,0,1,9]}
# 曲がよく聴かれていた月（発売日、またはオリコン週間1位の時期から。前年発売で年明けまで続いたヒットは1）
SONG_M={
1990:{"おどるポンポコリン":4,"浪漫飛行":4,"今すぐKiss Me":2,"さよなら人類":5,"OH YEAH!":4,"Dear Friend":7,"情熱の薔薇":7,"真夏の果実":7,"唇から媚薬":1,"太陽のKomachi Angel":6,
 "MIDNIGHT TAXI":1,"NO TITLIST":2,"見逃してくれよ!":3,"荒野のメガロポリス":2,"Sexy Music":4,"にちようび":7,"千流の雫":5,"JEALOUSYを眠らせて":6,"PURE GOLD":6,"水に挿した花":11,
 "ジュリアン":12,"サイレント・イヴ":11,"愛しい人よGood Night...":10,"壊れかけのRadio":7,"悪の華":2,"1990":3,"THE POINT OF LOVERS' NIGHT":7,"TIME TO COUNTDOWN":9,"Easy Come, Easy Go!":9,"If We Hold On Together":1},
1991:{"ラブ・ストーリーは突然に":2,"SAY YES":7,"愛は勝つ":1,"どんなときも。":6,"はじまりはいつも雨":3,"あなたに会えてよかった":5,"LADY NAVIGATION":3,"しゃぼん玉":10,"Eyes to me":4,"ALONE":10,
 "Wednesday Moon":4,"KISS":5,"Please":5,"ネオ・ブラボー!!":7,"僕はこの瞳で嘘をつく":11,"ヒバリのこころ":3,"Good-bye My Loneliness":2,"冬がはじまるよ":11,"LOVE TRAIN":6,"BEAT EMOTION":7,"WILD HEAVEN":11},
1992:{"君がいるだけで":5,"悲しみは雪のように":2,"BLOWIN'":5,"それが大事":1,"涙のキッス":7,"ガラガラヘビがやってくる":1,"もう恋なんてしない":5,"if":7,"PIECE OF MY WISH":1,"浅い眠り":7,"ZERO":10,
 "LOVE SONG":3,"いつまでも変わらぬ愛を":4,"一番偉い人へ":7,"決戦は金曜日":8,"晴れたらいいね":9,"クリスマスキャロルの頃には":11,"世界中の誰よりきっと":11,"私がオバさんになっても":6,"君がいた夏":8,"眠れない夜を抱いて":8,
 "Choo Choo TRAIN":1,"恋をしようよ Yeah! Yeah!":3,"KISS ME":12},
1993:{"YAH YAH YAH":3,"愛のままにわがままに 僕は君だけを傷つけない":3,"ロード":1,"エロティカ・セブン":7,"裸足の女神":6,"負けないで":1,"時の扉":2,"真夏の夜の夢":7,"揺れる想い":5,"もっと強く抱きしめたなら":7,
 "このまま君だけを奪い去りたい":3,"愛を語るより口づけをかわそう":4,"夏の日の1993":4,"go for it!":9,"慟哭":2,"おさえきれない この気持ち":2,"夏を待ちきれなくて":5,"恋せよ乙女":7,"No.1":9,"RUN":10,
 "一途な恋":10,"真夜中のダンディー":10,"風に吹かれて":11,"きっと忘れない":11,"優しい雨":2,"がじゃいも":1,"だってそうじゃない!?":11,"Bye For Now":1},
1994:{"innocent world":6,"ロマンスの神様":1,"恋しさと せつなさと 心強さと":7,"Don't Leave Me":2,"空と君のあいだに":5,"Hello, my friend":7,"survival dAnce 〜no no cry more〜":5,"あなただけ見つめてる":1,"BOY MEETS GIRL":6,"世界が終るまでは…":6,
 "TRUE LOVE":1,"It's only love":3,"愛が生まれた日":2,"CROSS ROAD":1,"OH MY LITTLE GIRL":1,"瞳そらさないで":6,"この愛に泳ぎ疲れても":2,"がんばりましょう":9,"GAMBAらなくちゃね":3,"Wherever you are":4,
 "夏を抱きしめて":5,"Miss You":7,"こんなにそばに居るのに":8,"Tomorrow never knows":11,"春よ、来い":10,"永遠の夢に向かって":10,"Rusty Nail":7,"TRUE BLUE":9,"VIRGIN BEAT":9,"Hey Hey おおきに毎度あり":3},
1995:{"LOVE LOVE LOVE":7,"WOW WAR TONIGHT 〜時には起こせよムーヴメント〜":3,"HELLO":2,"Tomorrow never knows":1,"シーソーゲーム 〜勇敢な恋の歌〜":8,"Hello, Again 〜昔からある場所〜":8,"奇跡の地球":1,"TOMORROW":5,"ロビンソン":4,"LOVE PHANTOM":10,
 "CRAZY GONNA CRAZY":1,"【es】〜Theme of es〜":5,"ねがい":5,"LOVE ME, I LOVE YOU":7,"KNOCKIN' ON YOUR DOOR":5,"ら・ら・ら":2,"ズルい女":5,"GOING GOING HOME":7,"突然":7,"まいっか":2,
 "あなただけを 〜Summer Heartbreak〜":7,"サンキュ.":2,"碧いうさぎ":5,"強い気持ち・強い愛":2,"涙がキラリ☆":7,"masquerade":2,"Overnight Sensation 〜時代はあなたに委ねてる〜":3,"Body Feels EXIT":10,"Over Drive":4,"Feel Like dance":8,"ガッツだぜ!!":12},
1996:{"名もなき詩":2,"DEPARTURES":1,"LA・LA・LA LOVE SONG":5,"チェリー":4,"花 -Mémento-Mori-":4,"空も飛べるはず":2,"愛の言霊 〜Spiritual Message〜":5,"I'm proud":3,"Don't wanna cry":3,"Chase the Chance":1,
 "You're my sunshine":6,"あなたに逢いたくて 〜Missing You〜":4,"アジアの純真":5,"これが私の生きる道":10,"ALICE":4,"そばかす":2,"マイ フレンド":1,"心を開いて":5,"青いイナズマ":7,"SHAKE":11,
 "涙の影":7,"あつくなれ":7,"Another Orion":9,"Is this love":9,"渚":9,"Swallowtail Butterfly 〜あいのうた〜":9,"Can't Stop Fallin' in Love":11,"Dahlia":3,"END OF SORROW":3,"マシンガンをぶっ放せ":8,"MADE IN JAPAN":2,"To Love You More":1},
1997:{"CAN YOU CELEBRATE?":2,"硝子の少年":7,"ひだまりの詩":5,"FACE":1,"STEADY":1,"PRIDE":1,"YOU ARE THE ONE":1,"Everything (It's you)":2,"HOWEVER":8,"White Love":10,"白い雲のように":1,"Red Angel":1,
 "Hate tell a lie":4,"Glass":4,"Calling":7,"口唇":5,"Don't you see!":1,"愛なんだ":2,"スカーレット":2,"FIREBALL":3,"サーキットの娘":3,"Go! Go! Heaven":4,"渚にまつわるエトセトラ":5,"How to be a Girl":5,
 "For the moment":6,"大スキ!":6,"永遠":8,"Liar! Liar!":9,"WHITE BREATH":10,"Give me a Shake":4,"ESCAPE":6,"WHITE SILENT NIGHT":12},
1998:{"誘惑":4,"夜空ノムコウ":1,"my graduation":2,"Timing":4,"SOUL LOVE":4,"長い間":1,"HONEY":7,"愛されるより 愛したい":1,"Time goes by":2,"全部だきしめて":7,"ピンク スパイダー":5,"明日が聴こえる":1,
 "ALL MY TRUE LOVE":10,"花葬":7,"snow drop":10,"Face the change":1,"winter fall":1,"球根":2,"終わりなき旅":10,"ニシエヒガシエ":3,"DIVE TO BLUE":3,"さまよえる蒼い弾丸":4,"There will be love there 〜愛のある場所〜":6,
 "冷たい花":8,"Forever yours":6,"運命のルーレット廻して":9,"カムフラージュ":11,"Be with you":11,"HOT LIMIT":6,"ever free":5,"STORM":4,"抱いてHOLD ON ME!":9,"Wanna Be A Dreammaker":8},
1999:{"だんご3兄弟":3,"Winter,again":2,"A":8,"energy flow":5,"Automatic":1,"Addicted To You":11,"Movin' on without you":2,"LOVEマシーン":9,"Be with you":1,"HEAVEN'S DRIVE":4,"フラワー":5,"Boys & Girls":7,"ラストチャンス":1,
 "光の射す方へ":1,"朝がまた来る":1,"そのスピードで":2,"やめないで,PURE":3,"My first love":3,"MIND GAMES":4,"LOVE 〜Destiny〜":4,"I'll be":5,"SURVIVAL":5,"BE TOGETHER":7,"雨のMelody":10,"すべてへ":10,"HEAVEN":12,
 "Grateful Days":5,"A・RA・SHI":11,"ちょこっとLOVE":11,"ギリギリchop":6,"遠くまで":1},
2000:{"TSUNAMI":1,"桜坂":4,"Wait & See 〜リスク〜":4,"Love, Day After Tomorrow":1,"SEASONS":6,"らいおんハート":8,"恋のダンスサイト":1,"今夜月の見える丘に":2,"NEO UNIVERSE":1,"HAPPINESS":1,"口笛":1,"好きになってく 愛してく":2,
 "Stay by my side":3,"ハッピーサマーウェディング":5,"May":5,"夏の王様":7,"For You":6,"MERMAID":7,"be alive":7,"NOT FOUND":8,"I WISH":9,"Everything":10,"M":12,"サウダージ":9,"サボテン":10,"嗚呼、青春の日々":5,
 "飛べない鳥":11,"青春時代1.2.3!":8,"慎吾ママのおはロック":8,"GRAVITY":3}}
# 季節そのものを歌った曲（その季節のコーナーでだけ流す）
THEME={"真夏の果実":"夏","夏の日の1993":"夏","夏を待ちきれなくて":"夏","夏を抱きしめて":"夏","真夏の夜の夢":"夏","あなただけを 〜Summer Heartbreak〜":"夏",
 "夏の王様":"夏","ハッピーサマーウェディング":"夏","HOT LIMIT":"夏","渚にまつわるエトセトラ":"夏","エロティカ・セブン":"夏",
 "サイレント・イヴ":"冬","冬がはじまるよ":"冬","悲しみは雪のように":"冬","クリスマスキャロルの頃には":"冬","DEPARTURES":"冬","White Love":"冬",
 "WHITE BREATH":"冬","WHITE SILENT NIGHT":"冬","snow drop":"冬","winter fall":"冬","Winter,again":"冬","ロマンスの神様":"冬",
 "桜坂":"春","チェリー":"春","my graduation":"春"}
