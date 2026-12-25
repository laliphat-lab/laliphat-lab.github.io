# Multiscale Robotics & Applied Edge AI Lab

เว็บไซต์ภาษาอังกฤษและไทยของแล็บ ภาควิชาวิศวกรรมเครื่องกล มหาวิทยาลัยธรรมศาสตร์ ออกแบบให้ใช้กับ GitHub Pages โดยให้หน้าแรกภาษาอังกฤษอยู่ที่ `/` และภาษาไทยอยู่ที่ `/th/`

## รูปแบบเว็บไซต์

Hybrid D: หน้าแรกทั้งสองภาษาใช้โทนกรมท่าเข้มและฟ้าเทอร์ควอยซ์ ส่วนหน้ารายละเอียดงานวิจัย คลังผลงาน และทีมวิจัยใช้โทนสว่างสำหรับการอ่านเชิงวิชาการ

## เผยแพร่บน GitHub Pages

1. ลงชื่อเข้า GitHub ด้วยบัญชีเดิม หากยังใช้ชื่อ `ALM8888` ให้เปิด **Settings → Account → Change username** และยืนยันชื่อ `laliphat-lab` ตามที่ GitHub แสดง เมื่อเปลี่ยนแล้วให้ใช้โปรไฟล์ `https://github.com/laliphat-lab` [ตั้งค่าบัญชี](https://github.com/settings/admin)
2. เมื่อชื่อบัญชีเป็น `laliphat-lab` ให้สร้าง public repository ชื่อ `laliphat-lab.github.io` ใต้บัญชีนี้ [สร้าง repository](https://github.com/new?name=laliphat-lab.github.io)
3. แตกไฟล์ ZIP แล้วอัปโหลดไฟล์และโฟลเดอร์ **ภายใน** ไปที่รากของสาขา `main` ไฟล์ `index.html` ต้องอยู่ระดับเดียวกับ `assets/` และ `th/` จากนั้นกด **Commit changes**
4. เปิด **Settings → Pages → Build and deployment** เลือก **Deploy from a branch** จากนั้นเลือก **main** และ **/(root)** แล้วกด **Save**
5. เมื่อ GitHub แสดง **Visit site** ให้เปิด `https://laliphat-lab.github.io/` และลองกด **ไทย** เพื่อดูหน้าอีกภาษา [คู่มือ GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## ดูในเครื่อง

เปิด `index.html` จากโฟลเดอร์ที่แตก ZIP แล้วได้ทันที รูป แบบอักษร และสคริปต์อยู่ในชุดไฟล์ทั้งหมด ลิงก์วารสาร วิดีโอต้นฉบับ และมหาวิทยาลัยเปิดผ่านอินเทอร์เน็ต ส่วนการค้นหาและตัวกรองทำงานในเบราว์เซอร์

## เพิ่มผลงานหรือแก้เนื้อหา

| ต้องการแก้ | ตำแหน่ง |
| --- | --- |
| คำแนะนำแล็บ อีเมลติดต่อ หรือภาพในแกลเลอรี | `content/site.json` |
| หกสาขาวิจัย คำอธิบาย และผลงานที่เกี่ยวข้อง | `content/areas.json` |
| บทความ งานประชุม และต้นแบบ | `content/contributions.json` |
| ประวัติทีม เนื้อหาหลัก และป้ายเมนู | `tools/build.py` |
| รายการทุนวิจัยที่มีหลักฐานสาธารณะและโอกาสการสนับสนุน | `content/funding.json` |
| สี แบบอักษร และรูปแบบหน้าจอ | `assets/site.css` |
| รูปภาพ | `assets/` |

ข้อมูลสองภาษาใน JSON เรียงภาษาอังกฤษก่อนภาษาไทย เมื่อเพิ่มผลงานให้กำหนด `id` ที่ไม่ซ้ำ เลือกประเภท `journal`, `conference` หรือ `prototype` ปีที่ไม่มีบันทึกใช้ `null` ลิงก์ที่มี DOI ให้ใช้หน้า DOI ส่วนรายการที่มีเฉพาะในคลังเดิมให้ใส่ลิงก์แหล่งนั้น จำนวนผลงานและตัวกรองจะคำนวณจากรายการโดยอัตโนมัติ

เมื่อแก้ข้อมูล JSON หรือแม่แบบ ให้เรียกคำสั่งนี้จากรากโครงการด้วย Python 3.9 ขึ้นไป แล้ว commit หน้า HTML ที่สร้างใหม่พร้อมไฟล์ที่แก้ไข

```sh
python tools/build.py
```

หน้า HTML ในชุดนี้สร้างไว้แล้ว การเปิดใช้งาน GitHub Pages ทำได้ทันที หลังแก้ CSS, JavaScript หรือเปลี่ยนรูปที่ใช้ชื่อไฟล์เดิม สามารถ commit ไฟล์ที่แก้ได้โดยตรง

## แหล่งข้อมูลและภาพ

คลังผลงานย้ายมาจาก Google Sites ของแล็บ แยกรายการบทความกับงานประชุมตามที่แล็บบันทึกไว้ ชื่อเรื่องบางรายการปรับตามระเบียนของสำนักพิมพ์เมื่อมี DOI หมวดสิทธิบัตรและต้นแบบใช้การจัดกลุ่มของเว็บเดิม รายการที่ไม่ระบุปีแสดงคำว่า “ไม่ระบุปี” [คลังผลงานเดิม](https://sites.google.com/view/laliphatlab/contributions)

ภาพเครื่อง HyBrid และภาพหัวหน้าหน่วยวิจัยมาจากเว็บไซต์เดิมของแล็บ ภาพ G1 มาจากวิดีโอที่แล็บเผยแพร่ไว้ ส่วนภาพขยายหุ่นยนต์ทรงเกลียวและภาพขดลวดโซลินอยด์มาจากบทความ Energies ของทีมวิจัยภายใต้ CC BY 4.0 ชื่อผู้สร้าง ต้นฉบับ และรายละเอียดการครอบตัดดูได้ที่ **People → Image credits** ภาพวาดสีน้ำเงินประจำสาขาเป็นภาพประกอบที่สร้างด้วย AI แบบอักษรและใบอนุญาตอยู่ใน `assets/fonts/`

โลโก้ทางการของแล็บใน `assets/MRL.png` เป็นไฟล์ต้นฉบับที่เจ้าของแล็บส่งมาโดยตรง โดยแสดงภาพเต็มและรักษาสัดส่วนเดิม

## Lab Internal — shared password

เมนู Lab Internal เป็นหน้าที่ถอดรหัสข้อมูลภายในในเบราว์เซอร์ผ่าน HTTPS ด้วย AES-256-GCM และ PBKDF2-SHA256 จากรหัสผ่านกลาง โดยไม่ส่งรหัสผ่านไปยัง GitHub และไม่เก็บรหัสผ่านไว้ใน source code ข้อมูลที่เผยแพร่ใน `assets/internal-content.v1.json` เป็น ciphertext เท่านั้น เมื่อรีเฟรชหน้า ออกจากหน้า หรือคลิก Lock จะต้องปลดล็อกใหม่

ระบบจำกัดการลองรหัสผ่านผ่านหน้าเว็บ: ผิดติดต่อกันครั้งที่ 6–10 ระงับการลองใหม่ 60 วินาทีต่อครั้ง ครั้งที่ 11 เป็นต้นไป 300 วินาทีต่อครั้ง เมื่อปลดล็อกสำเร็จจึงรีเซ็ตจำนวนครั้ง โดยใช้ localStorage ร่วมกันระหว่างหน้าไทยและอังกฤษใน browser profile เดียวกัน และใช้ Web Locks API เพื่อป้องกันการลองพร้อมกันข้ามแท็บเมื่อเบราว์เซอร์รองรับ ข้อมูลที่เก็บมีเพียงจำนวนครั้งและเวลาสิ้นสุดการระงับ ไม่เก็บรหัสผ่านหรือข้อมูลระบุตัวอุปกรณ์ วิธีนี้เป็นการจำกัดการลองผ่านหน้าเว็บแบบ client-side เท่านั้น ไม่ใช่การบล็อกระดับอุปกรณ์หรือเซิร์ฟเวอร์ และไม่สามารถป้องกันการเดารหัสจาก ciphertext แบบ offline ได้

หากต้องการเปลี่ยนรหัสผ่านหรือแก้เนื้อหา ให้เก็บ JSON ต้นฉบับอย่างปลอดภัย **นอก repository สาธารณะ** (ตัวอย่างโครงสร้าง: `{"en":{"title":"Lab Internal","description":"...","resources":[]},"th":{"title":"Lab Internal","description":"...","resources":[]}}` โดย resource แต่ละตัวสามารถมี `title`, `description`, `url` ที่เป็น HTTPS และ `linkLabel`) จากนั้นติดตั้งแพ็กเกจ `cryptography` ในเครื่องและรัน `python tools/encrypt_internal.py /path/to/private/internal.json` โดยป้อนรหัสผ่านที่โปรแกรมถาม ไม่ต้องพิมพ์รหัสผ่านลงใน command line หรือ commit ก่อนเผยแพร่ตรวจสอบว่า commit มีเฉพาะ ciphertext ไม่ใช่เอกสารต้นฉบับหรือรหัสผ่าน

ข้อจำกัด: GitHub Pages เป็น static hosting ไม่มีการตรวจสอบบัญชีรายบุคคลที่เซิร์ฟเวอร์ ผู้เข้าชมสามารถดาวน์โหลดไฟล์ ciphertext ไปพยายามเดารหัสผ่านได้ จึงต้องใช้รหัสผ่านสุ่มที่มีความยาวและคาดเดายาก ไม่สามารถเพิกถอนการเข้าถึงสำเนาที่ดาวน์โหลดไปแล้วได้ และการเปลี่ยนรหัสผ่านจะไม่ป้องกัน ciphertext รุ่นเก่าที่ค้างอยู่ในประวัติ Git หากเคยมีผู้ทราบรหัสผ่านเดิม การเปิดลิงก์ภายนอกหรือไฟล์ดาวน์โหลดต้องใช้สิทธิ์ของบริการนั้นเอง ห้ามเผยแพร่ไฟล์ลับแบบ plaintext ใน repository นี้ สำหรับข้อมูลลับ งานที่ยังไม่ตีพิมพ์ หรือการควบคุมสิทธิ์รายบุคคล ควรใช้บริการเก็บข้อมูลที่มีระบบยืนยันตัวตนและตรวจสอบสิทธิ์ที่เซิร์ฟเวอร์

### Research Papers — bulk bibliography

ขอบเขตหมวด Smart Composite & Soft Materials: วัสดุผสมที่มีเมทริกซ์อ่อน/ยืดหยุ่นและมี magnetic micro/nanoparticles (NdFeB, Fe3O4, carbonyl iron เป็นต้น) หรือ MXene (เช่น Ti3C2Tx) รวมถึง hybrid ที่ใช้ทั้งสอง; คำค้นเพิ่มเติม: magnetoactive elastomer, magnetorheological elastomer, magnetic hydrogel, MXene/PDMS, MXene/Ecoflex, MXene/TPU, stretchable MXene composite, MXene conductive hydrogel, flexible strain/pressure sensors และ smart soft actuators. คัดบทความวิจัย/ทบทวนจากปี 2000–ปัจจุบันตามเงื่อนไข Q1 อย่างน้อยหนึ่งฐาน (Scopus CiteScore หรือ JCR JIF), ไม่รับ Elsevier/MDPI, ตรวจ DOI และหลักฐานอันดับจริง, ไม่รวมงานที่เพียงกล่าวถึงสนามแม่เหล็กหรือ MXene โดยไม่เกี่ยวข้องกับวัสดุอ่อน/วัสดุผสม เก็บในหมวด `smart-materials` และหมวดเดิมร่วมกันตามความเกี่ยวข้อง เมื่ออัปเดตคลังรายวันให้ค้นหมวดนี้ด้วย

Lab Internal → Research Papers มีคลังบทความวารสารแยกเป็น 9 หมวด (milli/micro/nano, small-scale, humanoid, quadruped, biomimetic soft robotics, soft gripper, Edge AI wearables, Advanced & Learning-Based Control และ Smart Composite & Soft Materials) พร้อมการค้นหา กรองปี (2000–ปัจจุบัน) สำนักพิมพ์ วารสาร และ Scopus Q1 / JCR Q1 / Q1 ทั้งสองฐาน และแบ่งหน้า 25 รายการ เรียงปีใหม่ไปเก่า ข้อมูลทุกหมวดอยู่ใน vault ที่เข้ารหัส ไม่อยู่ใน JavaScript หรือ HTML สาธารณะ หมวด Advanced & Learning-Based Control, Smart Composite & Soft Materials และป้ายเทคนิค/วัสดุจะจำแนกเพิ่มเติมจากข้อมูลดัชนีที่ถอดรหัสแล้วในเบราว์เซอร์ (ไม่ใช่การตรวจสอบฉบับเต็ม) บทความหนึ่งรายการอยู่ได้หลายหมวดและนับ DOI เพียงครั้งเดียวในยอดรวม

คลังฉบับขยายไม่รวมบทความ Elsevier หรือ MDPI และรับวารสาร Q1 อย่างน้อยหนึ่งฐานใน Scopus (CiteScore) หรือ JCR (JIF) โดยแสดงอันดับที่ดีที่สุดพร้อมปีอ้างอิงและลิงก์หลักฐานแยกกัน (ส่วนใหญ่ปี 2025) ข้อมูลอันดับได้จากแหล่งอ้างอิงสาธารณะ ไม่ใช่การส่งออกโดยตรงจากฐานสมาชิก และไม่ได้ยืนยันอันดับในปีตีพิมพ์ของแต่ละบทความ คลังยังไม่ใช่การรวบรวมแบบครบถ้วนทั้งสองฐาน

สำหรับคลังหลายพันรายการ ให้ค้นใน Scopus, Web of Science หรือ [OpenAlex](https://docs.openalex.org/api-entities/works) แบบแบ่งตามหมวดและช่วงปี 2000–ปัจจุบัน ส่งออกชื่อเรื่อง DOI วารสาร ISSN ปีตีพิมพ์ และบทคัดย่อ, กรองเฉพาะ journal article/review, ตรวจ Q1 จากตารางวารสารตาม ISSN และปีที่เลือก, ตรวจความตรงหมวด และจัดทำสรุปใหม่หนึ่งบรรทัดต่อบทความทั้งสองภาษา สำหรับ Edge AI ให้เน้นการประมวลผลบนอุปกรณ์สวมใส่หรืออุปกรณ์พกพา (รวมงานพื้นฐานด้านการนำทางและการรับรู้ของ wearable) ไม่ใช่เพียงเซนเซอร์ที่อัปโหลดข้อมูลไปประมวลผลภายนอก

ตัวนำเข้า CSV รองรับการเพิ่ม/แก้ไขรายการโดย DOI แบบ batch และการจัดหมวดซ้ำหากบทความเกี่ยวข้องหลายสาขา คลังจะนับจำนวนบทความไม่ซ้ำใน All papers โดยอัตโนมัติ

```
category,year,title,journal,publisher,doi,summary_en,summary_th,scopus_year,scopus_quartile,scopus_url,jcr_year,jcr_quartile,jcr_url
```

category ใช้ `micro`, `small`, `humanoid`, `quadruped`, `soft-biomimetic`, `soft-gripper`, `wearable`, `advanced-control`, `smart-materials` โดยระบุได้หลายหมวดคั่นด้วย semicolon (เช่น `micro;advanced-control`) และการนำเข้าใหม่จะรักษาหมวดที่อยู่เดิมไว้; ต้องมีอันดับ Q1 จาก Scopus (CiteScore) หรือ JCR (JIF) อย่างน้อยหนึ่งฐาน; แต่ละฐานระบุปี ควอไทล์ (Q1–Q4) และ URL HTTPS ของหลักฐาน หรือเว้นครบทั้งสามช่องหากยังไม่ยืนยัน; ไม่รับสำนักพิมพ์ Elsevier หรือ MDPI ตัวนำเข้าไม่ตรวจสอบความถูกต้องของหลักฐานทางวิชาการเอง

```sh
python tools/import_research_papers.py /path/outside/repo/reviewed-papers.csv
```

ป้อนรหัสผ่านปัจจุบันที่โปรแกรมถาม (ไม่พิมพ์ในคำสั่ง) จากนั้นเผยแพร่เฉพาะ `assets/internal-content.v1.json` รุ่นที่เข้ารหัสใหม่ อย่า commit CSV ต้นฉบับ ไฟล์ abstracts หรือรหัสผ่าน


### Abstract 3W1H — bilingual structured reviews

Retain the historical internal storage field `abstract5w1h` for compatibility. Present, search and import only What, Where, Why and How. Existing Who/When fields are removed on the next authorized encrypted apply; bibliographic dates and author metadata remain unchanged.

สรุปจาก abstract จริงที่ตรวจ DOI ตรงกัน (หน้า publisher, OpenAlex, Crossref, PubMed/Europe PMC ตามที่เข้าถึงได้) โดยใช้ภาษาง่าย ไทย–อังกฤษ ไม่อ้างว่าอ่านฉบับเต็มและไม่คัดลอก abstract ทั้งฉบับ ให้แยก What (สิ่งที่ศึกษา/ผลหลัก), Where (บริบทหรือสถานที่ทดลองถ้าระบุ), Why (ปัญหาและวัตถุประสงค์), How (วิธีการและผลเชิงปริมาณที่ abstract ระบุ). ใช้ metadata ที่ยืนยันจริงสำหรับปี/ชื่อผู้แต่ง; หากไม่มีข้อมูล ให้ระบุ "ไม่ระบุในบทคัดย่อ" / "Not stated in the abstract" ไม่อนุมานสถานที่หรือผลทดลอง หากไม่พบ abstract ไม่สร้าง 3W1H จากชื่อเรื่องเพียงอย่างเดียว และคงสถานะยังไม่ได้ตรวจทานไว้

เก็บฟิลด์เพิ่มเติมในแต่ละ paper object ของ vault version 2 โดยไม่เปลี่ยน schema version:

```json
{"abstract5w1h":{"sourceUrl":"https://…","sourceLabel":"Publisher abstract","reviewedAt":"YYYY-MM-DD","fields":{"what":{"en":"…","th":"…"},"where":{"en":"…","th":"…"},"why":{"en":"…","th":"…"},"how":{"en":"…","th":"…"}}}}
```

ตัวนำเข้า batch สำหรับ DOI ที่มีอยู่ในคลังแล้ว:
```csv
doi,source_url,source_label,reviewed_at,what_en,what_th,where_en,where_th,why_en,why_th,how_en,how_th
```
```sh
python tools/import_abstract_5w1h.py /path/outside/repo/reviewed-abstracts.csv
```

ต้องมีทุกช่อง สรุปต้นฉบับอย่างกระชับ ตรวจแหล่งที่มา HTTPS และวันที่ตรวจ; ตัวนำเข้าใช้ DOI canonical อัปเดตทุกหมวดที่มี DOI เดียวกันโดยไม่เพิ่ม DOI ใหม่หรือเปลี่ยนอันดับ/metadata เดิม ตัวนำเข้าตรวจโครงสร้างเท่านั้น ไม่ตรวจความถูกต้องทางวิชาการ เรียกตัวนำเข้าหลังเพิ่มเปเปอร์ใหม่ด้วยตัวนำเข้า Research Papers ตามปกติ ผู้ใช้ป้อนรหัสผ่านเดิมใน terminal เฉพาะเมื่อมีสิทธิ์ ห้าม commit CSV ต้นฉบับ/บทคัดย่อ/รหัสผ่าน เผยแพร่เฉพาะ ciphertext ที่เข้ารหัสใหม่ การ์ดแสดงผลแบบขยายพร้อมลิงก์ source และวันที่ตรวจ และตัวนับไม่ซ้ำใช้เฉพาะ DOI ที่มีครบทั้ง 4 หัวข้อ (What, Where, Why, How) ในสองภาษา พร้อมแหล่งที่มาและวันที่ตรวจ; สรุปเดิมที่ครบทั้ง 4 หัวข้อยังคงนับเป็น reviewed
