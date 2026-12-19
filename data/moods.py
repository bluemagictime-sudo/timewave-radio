# ニュースのムード（data内の並び順）: b=明るい c=落ち着いた s=重い
NEWS={1990:"cbbccbc",1991:"sscbccc",1992:"bcbbcbs",1993:"bbsccbb",1994:"cbbbbbs",1995:"sscbcbb",
 1996:"bcssbbs",1997:"csbbcss",1998:"bbbbbcs",1999:"bscbbcb",2000:"ccbbscb"}
# 悲しい出来事に触れる年の口上（open の 0 始まりの番号。v1.84）
OPEN_SAD={1995:[0,6]}
# 落ち着いた曲（バラード・ミディアム）。それ以外は明るい曲扱い
CALM=set("""Dear Friend|真夏の果実|壊れかけのRadio|サイレント・イヴ|水に挿した花|千流の雫|If We Hold On Together|愛しい人よGood Night...|PURE GOLD|JEALOUSYを眠らせて
SAY YES|はじまりはいつも雨|あなたに会えてよかった|しゃぼん玉|Eyes to me|ALONE|Wednesday Moon|Good-bye My Loneliness
悲しみは雪のように|涙のキッス|もう恋なんてしない|if|PIECE OF MY WISH|浅い眠り|LOVE SONG|いつまでも変わらぬ愛を|クリスマスキャロルの頃には|世界中の誰よりきっと|眠れない夜を抱いて|君がいた夏
ロード|時の扉|もっと強く抱きしめたなら|このまま君だけを奪い去りたい|慟哭|優しい雨|きっと忘れない|No.1|RUN|真夜中のダンディー
空と君のあいだに|Hello, my friend|世界が終るまでは…|TRUE LOVE|愛が生まれた日|CROSS ROAD|OH MY LITTLE GIRL|この愛に泳ぎ疲れても|Miss You|こんなにそばに居るのに|Tomorrow never knows|春よ、来い|Wherever you are
LOVE LOVE LOVE|Hello, Again 〜昔からある場所〜|奇跡の地球|TOMORROW|ロビンソン|【es】〜Theme of es〜|サンキュ.|碧いうさぎ|涙がキラリ☆
名もなき詩|花 -Mémento-Mori-|空も飛べるはず|I'm proud|Don't wanna cry|あなたに逢いたくて 〜Missing You〜|マイ フレンド|心を開いて|Swallowtail Butterfly 〜あいのうた〜|Another Orion|渚|To Love You More
CAN YOU CELEBRATE?|硝子の少年|ひだまりの詩|FACE|STEADY|PRIDE|YOU ARE THE ONE|Everything (It's you)|HOWEVER|White Love|白い雲のように|Glass|永遠|スカーレット|Calling|WHITE SILENT NIGHT
夜空ノムコウ|my graduation|長い間|Time goes by|全部だきしめて|snow drop|花葬|終わりなき旅|球根|カムフラージュ|Be with you|ALL MY TRUE LOVE|明日が聴こえる|winter fall
Winter,again|A|energy flow|Automatic|Addicted To You|ラストチャンス|光の射す方へ|朝がまた来る|My first love|I'll be|すべてへ|HEAVEN|雨のMelody|LOVE 〜Destiny〜
TSUNAMI|桜坂|Love, Day After Tomorrow|SEASONS|らいおんハート|口笛|好きになってく 愛してく|Stay by my side|For You|Everything|M|NOT FOUND|飛べない鳥|be alive""".replace("\n","|").split("|"))
