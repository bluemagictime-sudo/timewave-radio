# 藍沢真琴の声 聴き比べ（2026-12-17）
- 聴き比べページ：https://claude.ai/artifact/8BbXjhVyvLhKumEFiBzeeG
- 声6人（Miki DpPUi15aFdxHd3pJG2EF／Kiyomi pdJqk51tDVoes2IzwOyU／Fumi PmgfHCGeS5b7sH90BOOJ／Kana dhGvgIx0X6G3xzSWqOye／Aya MXKtCrra8fvlDUbfKUT1／Rei LCjxmvbOHJFuUnh87ifL）×4文（lines.json）。API・eleven_v4・ja・数字はひらがな。音は api/
- 使ったクレジット：声 456（1文 16〜23、応答ヘッダー character-cost）＋文字起こし Scribe 24本（約3分）
- 文字起こし（asr_api.json）：24本すべて台本どおり
- ElevenCreative コネクター（https://api.elevenlabs.io/v1/mcp-creative）はこのセッションに無い。カスタムコネクターなので、claude.ai の「カスタマイズ → コネクター → カスタムコネクターを追加」で URL を入れ、ElevenLabs にログインして許可する（公式：https://elevenlabs.io/elevencreative-mcp ）。追加後に、MCP と API で同じ声になるか・発音辞書が効くかを試す
- 課金（公式ヘルプ）：新しい Starter は PAYG（前払いクレジット）。残高0で止まり、超過料金なし。自動チャージ（Auto Top Up）は自分でオンにしたときだけ。旧 Starter は更新日まで待つ。usage-based billing は Enterprise と旧 Creator 以上だけ、しかも自分でオンにし上限を決める
  - https://elevenlabs.io/docs/help-center/account/general/what-happens-when-i-run-out-of-credits
  - https://elevenlabs.io/docs/overview/administration/pay-as-you-go
  - https://elevenlabs.io/docs/help-center/account/general/what-is-usage-based-billing
- 半額キャンペーンの細かい条件は、公式ページの文面ではまだ確かめられていない（12-17 時点の MCP ページの帯は「First month for $1（12月29日まで）」で、新しく契約する人向け）
- 結果（12-17 19:50）：4文すべて Miki。声は Miki のまま決定

## コネクター（Elevenlabs MCP）で Miki を試した結果（2026-12-17 20:00 頃）
- 聴き比べページ：https://claude.ai/artifact/UvD2mMthT92gLXyRZMUaGS （ファイル版 compare_mcp_api.html）
- 作り方：creative_generate_speech、voice_id DpPUi15aFdxHd3pJG2EF（creative_list_voices で確認、名前 "Miki - Bright, Natural, Expressive"）、eleven_v4、model_parameters {language_code: ja}、generations_count 1。flow kcz6QGquZDq4zq6Ll9Gj。音は mcp/miki_1〜4.mp3（mp3 44.1kHz 128kbps、API 版と同じ形式）
- ダウンロード：download_url（elevenlabsusercontent.com）はこの環境のネットワーク設定で通らない。fallback_download_url（storage.googleapis.com、2時間で消える）で保存できた
- 同じ声か：同じ。文字起こし（asr_mcp.tsv）は4文とも API 版とほぼ同じ文字（4文目の「三曲」が「3曲」になっただけ）。音の特徴（MFCC の平均・ばらつき）の距離は、コネクター版 Miki と API 版 Miki が 1.7、ほかの5人とは 7.9〜10.3。声の高さの中央値も 238Hz と 239Hz
- クレジット：**コネクターのほうが高い**。コネクターは 24／20／22／29（計95、account_get_usage で 1772→1867 を確認）。同じ1文目を API でもう一度作ると 19（応答ヘッダー character-cost。音は api_recheck/miki_1.mp3）。前回 API の6人×4文は計456＝1文平均19。コネクターの値段は「半額にしたあと」の値（account_get_usage の mcp_promotion に「Speech の値段は 50% 引きを含む」とある）で、定価は1字1クレジット。eleven_v4 の API はもともと1字約0.4クレジットなので、半額でも API より約25% 高い
- 発音辞書：コネクターで作れる（agents_create_pronunciation_dictionary、id rRBt0giiqbbDMg1mPLRc、ルール2つ「TWR→タイムウェーブ・レディオ」「藍沢真琴→あいざわ まこと」）。ただしコネクターの声の生成には付けられない（creative_update_node で pronunciation_dictionary_locators を入れても空のまま残る）。同じ辞書を API で付けると効いた：「TWR、お相手は、藍沢真琴です。」→文字起こし「『タイムウェーブラジオ』お相手は相澤誠です。」（dict_test/api_with_dict.mp3、12クレジット）
- 結論：本番の声づくりは今まで通り API で。辞書はコネクターでも API でも作れて、API の生成で使う
