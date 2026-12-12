# Brain Game

Game 3D chạy trên web, dựng bằng **Three.js + Vite + TypeScript**.

Hướng game gồm các màn **hình học không gian** và **ảo ảnh thị giác**, nên Three.js được chọn để kiểm soát trực tiếp khối 3D, góc camera, phối cảnh, ánh sáng và vật liệu.

Bản đầu tiên là khung project có thể chơi thử: chạm/chọn quả cầu màu cam phát sáng để ghi điểm, kéo để xoay camera, cuộn hoặc chụm để phóng to/thu nhỏ. Điểm kỷ lục được lưu trong trình duyệt bằng `localStorage`. Đây là màn kiểm tra nền tảng, chưa phải màn hình học/ảo ảnh hoàn chỉnh.

## Chạy local

Yêu cầu Node.js bản mới.

```bash
npm install
npm run dev
```

Vite sẽ in địa chỉ local trong terminal.

## Kiểm tra và build

```bash
npm run typecheck
npm run build
npm run preview
```

Bản build nằm trong `dist/` và dùng đường dẫn asset tương đối (`base: "./"`), nên có thể deploy lên GitHub Pages, Cloudflare Pages hoặc một thư mục static bất kỳ.

## Cấu trúc

```text
src/
  game/
    GameApp.ts   # Renderer, scene, camera, input và vòng lặp game
    config.ts    # Thông số camera, màu sắc, giới hạn gameplay
    logic.ts     # Logic thuần, không phụ thuộc Three.js/DOM
    storage.ts   # Save localStorage có version
    levels/
      types.ts   # Loại màn: hình học không gian, ảo ảnh, phản xạ
      catalog.ts # Danh mục màn chơi và trạng thái triển khai
  ui/
    hud.ts       # Điểm, kỷ lục, thông báo và nút chơi lại
  main.ts        # Điểm khởi động
  style.css      # HUD và bố cục toàn màn hình
```

Nguyên tắc mở rộng: logic gameplay để trong module thuần, Three.js chỉ phụ trách hiển thị/input 3D, DOM phụ trách chữ và nút bấm. Thêm mini game mới bằng module riêng thay vì dồn mọi thứ vào `GameApp.ts`.

Danh mục ý tưởng:

- [`docs/mini-game-catalog.md`](docs/mini-game-catalog.md) — 144 mini game thuộc 12 nhóm, không giới hạn 2D/3D.
- [`docs/brain-training-game-catalog.md`](docs/brain-training-game-catalog.md) — bộ game tiêu biểu, game tham chiếu và danh sách ưu tiên ban đầu.

## Ghi chú kỹ thuật

- Renderer giới hạn pixel ratio tối đa 2 để tránh quá tải GPU trên điện thoại.
- Canvas tự resize theo container và camera cập nhật tỉ lệ khung hình.
- Save dùng khóa `brain-game-save-v1`; khi đổi cấu trúc save phải tăng version và viết migrate.
