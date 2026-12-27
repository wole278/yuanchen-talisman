import os
import json
from fontTools.subset import main as subset_main

REPO = r"e:\github\projects\yuanchen-talisman"
FONT_IN = os.path.join(REPO, "web", "public", "assets", "fonts", "LXGWWenKaiTC-Regular.ttf")
FONT_OUT = os.path.join(REPO, "web", "public", "assets", "fonts", "LXGWWenKaiTC-Subset.woff2")
JIAZI_JSON = os.path.join(REPO, "web", "src", "data", "jiazi60.json")

# All 7 x 56-char Traditional Beidou mantras (exact Daozang text including 炁)
MANTRAS = """
北斗延生回真四靈流輝下映朗達玄冥七元紀籍名列紫瓊保身續壽永亨利貞耳目開爽魂魄長寧攝養精炁與神同明延生自然上升玉清
北斗保命玄靈散陳丹田通暢運合仙真七元定籍名列紫文護身注壽福慶維新辟除妖惡善瑞日臻去來無礙與神同輪保命自然上升玉宸
北斗度厄高仙上靈流輝徧照內外肅清七元祿籍名列紫庭扶身延壽祿位長亨藏腑開朗動止咸寧光運合景與神同榮度厄自然上升玉京
北斗消災玄黃開陽仙靈影現明徹十方七元掌籍名列紫房衛身益壽長啟福詳明真降祐滌蕩凶殃華精炁結與神同鄉消災自然上升玉堂
北斗扶衰真宗降靈流霞散光仙仗交盈七元典籍名列紫營固身養壽慶合連並高玄接引優遊五明駕景飛翔與神同齡扶衰自然上升玉庭
北斗散禍玄映御空威靈備守妖邪絕蹤七元注籍名列紫彤榮身增壽享福無窮仙官扶衛步躡雲中正真降集與神同聰散禍自然上升玉宮
北斗益算明霞散敷流光普市真炁長扶七元度籍名列紫書治身添壽常處歡娛飛仙蹈舞遊宴玄都徹視表裏與神同居益算自然上升玉輿
"""

EXTRA_UI = """
元辰本命符牌上清瓊宮靈飛六甲左右上符北斗七元金玄羽章貪狼巨門祿存文曲廉貞武曲破軍
天樞天璇天璣天權玉衡開陽搖光甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥
金木水火土陰陽沖和既濟和田青黑塔青鴨蛋青羊脂白玉黃沁紅沁天然老雷擊棗木
如意卷雲太極玄珠古玉雙螭靈芝寶瓶子岡委角正面陽刻背面陰刻
0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz·—()（）「」《》：，。、
"""

chars = set(MANTRAS + EXTRA_UI)
if os.path.exists(JIAZI_JSON):
    with open(JIAZI_JSON, "r", encoding="utf-8") as f:
        for rec in json.load(f):
            for k in ["ganzhi", "palace", "yunuName", "yunuZi"]:
                chars.update(rec.get(k, ""))

chars = {c for c in chars if not c.isspace()}
text_file = os.path.join(REPO, "data-pipeline", "subset_chars.txt")
with open(text_file, "w", encoding="utf-8") as f:
    f.write("".join(sorted(chars)))

print(f"Subsetting {len(chars)} unique characters -> {FONT_OUT}")
subset_main([
    FONT_IN,
    f"--text-file={text_file}",
    "--flavor=woff2",
    f"--output-file={FONT_OUT}",
    "--layout-features=*",
])

sz = os.path.getsize(FONT_OUT)
print(f"Done! Subset WOFF2 size: {sz / 1024:.1f} KB")
# Remove the huge 15MB full TTF so it never enters Git
if os.path.exists(FONT_OUT) and sz > 20000:
    os.remove(FONT_IN)
    print("Removed 15MB full TTF, keeping lightweight subset WOFF2 only.")
