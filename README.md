# Brain Game — 144 mini game

Bộ sưu tập **144 mini game luyện tập trí óc** chạy trên web, thuộc 12 nhóm: trí nhớ, chú ý, tốc độ, điều hành, logic, toán, ngôn ngữ, hình học không gian, ảo ảnh thị giác, âm thanh/âm nhạc, vận động và sáng tạo/xã hội/kiến thức.

Game không giới hạn 2D hay 3D. Shell dùng chung quản lý danh sách, tìm kiếm, độ khó, điểm và tiến trình; từng mini game chọn renderer phù hợp: DOM/chữ, Canvas 2D, Three.js 3D, Web Audio hoặc kết hợp.

## Chạy local

Yêu cầu Node.js bản mới.

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in trong terminal. Có thể mở thẳng một game bằng URL:

```text
/?game=memory-matrix&difficulty=2&seed=12345
```

`seed` giúp tái hiện cùng một lượt chơi để kiểm tra hoặc chia sẻ thử thách.

## Kiểm tra và build

```bash
npm run typecheck
npm run build
npm run check:games
npm run preview
```

`check:games` build bản production rồi dùng Chromium headless mở từng game trong 144 game, thực hiện tương tác chính đầu tiên, rời game để kiểm tra dispose và báo game nào lỗi console/pageerror. Cần Chromium của Playwright trong cache hoặc đặt biến môi trường `CHROMIUM_PATH`.

Bản build nằm trong `dist/`, dùng đường dẫn asset tương đối (`base: "./"`), deploy được lên GitHub Pages, Cloudflare Pages hoặc thư mục static bất kỳ.

## Kiến trúc

Chi tiết tại [`docs/architecture.md`](docs/architecture.md). Tóm tắt:

```text
src/
  shell/       # App shell, progress, audio, RNG, DOM/Canvas/Three adapters, engines
  games/
    catalog.ts # Metadata 144 game
    registry.ts# Lazy-load module theo nhóm
    memory.ts, attention.ts, speed.ts, executive.ts,
    logic.ts, math.ts, language.ts, spatial.ts,
    illusion.ts, audio.ts, motor.ts, creativeSocial.ts
  main.ts
  style.css
tests/
  check-games.mjs
  visual-check.mjs
docs/
  architecture.md
  mini-game-catalog.md
  brain-training-game-catalog.md
```

Three.js chỉ tải khi mở nhóm game cần 3D. Tiến trình lưu trong `localStorage` khóa `brain-game-progress-v2`.

## Lưu ý nội dung

"Luyện tập trí óc" là tên thể loại game. Điểm trong game phản ánh tốc độ/độ chính xác ở từng nhiệm vụ, không phải chỉ số IQ hay chẩn đoán y khoa.
