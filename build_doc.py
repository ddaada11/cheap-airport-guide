# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(BASE, "assets")

doc = Document()

# ---- page setup (A4-ish) ----
for section in doc.sections:
    section.top_margin = Inches(0.9)
    section.bottom_margin = Inches(0.9)
    section.left_margin = Inches(1.0)
    section.right_margin = Inches(1.0)

content_width = 6.5  # inches approx

# ---- default fonts ----
normal = doc.styles["Normal"]
normal.font.name = "微软雅黑"
normal.font.size = Pt(11)
normal._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

def set_eastasia(run, font="微软雅黑"):
    run.font.name = font
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), font)
    rfonts.set(qn("w:ascii"), font)
    rfonts.set(qn("w:hAnsi"), font)

def style_heading_font(style_name, size, color=(0x1F, 0x3A, 0x5F), bold=True):
    st = doc.styles[style_name]
    st.font.name = "微软雅黑"
    st.font.size = Pt(size)
    st.font.bold = bold
    st.font.color.rgb = RGBColor(*color)
    rpr = st.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), "微软雅黑")
    rfonts.set(qn("w:ascii"), "微软雅黑")
    rfonts.set(qn("w:hAnsi"), "微软雅黑")

style_heading_font("Title", 20, (0x10, 0x2A, 0x43))
style_heading_font("Heading 2", 14, (0x1F, 0x3A, 0x5F))

def body(text, size=11, bold=False, color=None, space_after=6, align=None):
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run(text)
    r.bold = bold
    r.font.size = Pt(size)
    if color:
        r.font.color.rgb = RGBColor(*color)
    set_eastasia(r)
    return p

def h2(text):
    p = doc.add_heading(level=2)
    r = p.add_run(text)
    set_eastasia(r, "微软雅黑")
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    return p

def add_image(fname, width_in):
    path = os.path.join(ASSETS, fname)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(10)
    run = p.add_run()
    run.add_picture(path, width=Inches(width_in))

# ---- Title ----
t = doc.add_paragraph(style="Title")
t.alignment = WD_ALIGN_PARAGRAPH.CENTER
tr = t.add_run("美区 Apple ID 账户注册教程（保姆级教程）")
set_eastasia(tr, "微软雅黑")

# ---- category ----
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_after = Pt(14)
r = p.add_run("置顶  ·  iOS / iPadOS · 新手入门")
r.font.size = Pt(10)
r.font.color.rgb = RGBColor(0x8A, 0x8A, 0x8A)
set_eastasia(r)

# ---- 前言 ----
body("前言：注册美区Apple ID账户，可以下载Telegram、chatgpt、grok、X等等app，非常实用方便。", bold=True)
body("具体步骤如下：", bold=True)

# 1
h2("1、在iphone的浏览器中打开苹果ID账户注册地址:")
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(6)
r = p.add_run("https://account.apple.com/account")
r.font.color.rgb = RGBColor(0x1E, 0x6F, 0xD9)
r.underline = True
set_eastasia(r)

# 2
h2("2、填写注册信息")
body("美国身份注册信息：")

# identity table
rows = [
    ("姓氏 / Last name", "Johnson"),
    ("名字 / First name", "Henry"),
    ("国家 / 地区", "美国"),
    ("出生日期", "1977 年 5 月 1 日"),
]
tbl = doc.add_table(rows=0, cols=2)
tbl.style = "Light Grid Accent 1"
tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
for label, val in rows:
    cells = tbl.add_row().cells
    c0 = cells[0].paragraphs[0]
    r0 = c0.add_run(label)
    r0.bold = True
    set_eastasia(r0)
    c1 = cells[1].paragraphs[0]
    r1 = c1.add_run(val)
    set_eastasia(r1)
for row in tbl.rows:
    row.cells[0].width = Inches(2.4)
    row.cells[1].width = Inches(2.4)

body("已经为您生成已为您生成美国身份信息，请对照填入：", space_after=2)
add_image("01.jpg", 3.4)

# 3
h2("3、依次输入信息")
for line in [
    "邮箱：填写您能收到验证码的邮箱（QQ邮箱也支持注册）",
    "密码：设置您的登录密码",
    "确认密码：重复输入设置您的登陆密码，确认密码无误",
    "国家/地区：+86（中国大陆）",
    "电话号码：输入您的手机号码（用于收注册验证码）",
]:
    body(line, space_after=2)
add_image("02.jpg", 3.4)

# 4
h2("4、输入图片中验证字符，然后点击继续")
add_image("03.jpg", 3.4)

# 5
h2("5、依次输入验证码：邮箱验证码、短信验证码，然后点击继续")
add_image("04.jpg", 3.2)
add_image("05.jpg", 3.2)

# 6
h2("6、完成后应该看到如下界面")
add_image("06.jpg", 3.4)

# 7
h2("7、进入【设置】，登陆刚刚您注册好的账户")
body("（如果之前有账户登录了app store 或者 Apple ID，请先退出）")
add_image("07.jpg", 4.4)
add_image("08.jpg", 5.4)

# 8
h2("8、选择下方【手动登陆】")
add_image("09.jpg", 3.2)

# 9
h2("9、输入账号密码，然后依次完成：短信验证、解锁密码（一般是开机密码）")
add_image("10.jpg", 3.2)
add_image("11.jpg", 3.2)

# 10
h2("10、登陆成功后，进入Apple账户在【设置】中，应该能看到账户内容。")
add_image("12.jpg", 3.2)

# closing
body("现在您可以在美区App store中下载app，如需下载收费的app，建议在淘宝中搜索：苹果礼品卡，一定要注意是美区的礼品卡，国行礼品卡、香港礼品卡都无法使用。")

out = os.path.join(BASE, "美区Apple ID账户注册教程（保姆级教程）.docx")
doc.save(out)
print("SAVED:", out)
