# Kiến trúc shell đa renderer

## Mục tiêu

Chứa 144 mini game thuộc nhiều thể loại mà không ép tất cả vào một engine. Mỗi game chọn renderer phù hợp: DOM/chữ, Canvas 2D, Three.js 3D, Web Audio hoặc kết hợp. Thêm game mới không sửa shell; sửa một game không ảnh hưởng game khác.

## Sơ đồ

```text
index.html
  └─ src/main.ts
      └─ shell/App.ts                 Game shell
          ├─ Trang danh sách: tìm kiếm, lọc nhóm, độ khó, tiến trình
          ├─ Màn chơi: header, trạng thái, progress, kết quả, game kế tiếp
          ├─ shell/progress.ts        localStorage có version
          ├─ shell/audio.ts           Một AudioContext dùng chung
          ├─ shell/rng.ts             RNG có seed, replay/test được
          ├─ shell/dom.ts             Helper DOM + DisposeBag
          ├─ shell/canvas.ts          CanvasStage 2D, DPR cap, tọa độ logic
          ├─ shell/threeStage.ts      ThreeStage, raycast, OrbitControls
          ├─ shell/engines.ts         Engine dùng chung: choice/input/slider/sort/pair
          └─ games/registry.ts        Lazy-load theo nhóm
              ├─ games/catalog.ts     Metadata 144 game
              ├─ games/memory.ts      #1–12
              ├─ games/attention.ts   #13–24
              ├─ games/speed.ts       #25–36
              ├─ games/executive.ts   #37–48
              ├─ games/logic.ts       #49–60
              ├─ games/math.ts        #61–72
              ├─ games/language.ts    #73–84
              ├─ games/spatial.ts     #85–96
              ├─ games/illusion.ts    #97–108
              ├─ games/audio.ts       #109–120
              ├─ games/motor.ts       #121–132
              └─ games/creativeSocial.ts #133–144
```

## Hợp đồng mini game

Mỗi module nhóm export:

```ts
export const games: Record<string, MiniGameFactory> = {
  "memory-matrix": (root, ctx) => {
    // Dựng UI trong root, dùng ctx.rng cho ngẫu nhiên,
    // ctx.setStatus/setProgress để báo shell,
    // ctx.finish(result) đúng một lần khi xong.
    return { dispose: () => { /* hủy timer/listener/RAF/tài nguyên */ } };
  },
};
```

Quy ước bắt buộc:

1. Game bắt đầu ngay khi mount, trừ game âm thanh cần nút bắt đầu do chính sách autoplay.
2. Mọi timer/interval/listener/RAF phải hủy trong `dispose()` — dùng `DisposeBag`, `CanvasStage`, `ThreeStage`.
3. Ngẫu nhiên qua `ctx.rng` để URL `?game=<id>&difficulty=<1-3>&seed=<số>` tái hiện được một lượt chơi.
4. Điểm chuẩn hóa theo `maxScore`; shell tự ghi kỷ lục/tiến trình, game không tự ghi localStorage.
5. Độ khó 1/2/3 phải thay đổi thông số thật (số lượng, tốc độ, độ giống, thời gian), không chỉ đổi nhãn.
6. Nút/input thật, có nhãn truy cập; màu sắc không là tín hiệu duy nhất khi có thể kèm chữ/hình.
7. Logic chấm điểm tách khỏi renderer khi khả thi; nội dung tự thiết kế, không sao chép màn/asset của game khác.

## Vì sao lazy-load theo nhóm

- Trang danh sách không tải Three.js.
- Mở game chữ/2D/âm thanh không tải chunk 3D.
- Lỗi cú pháp/runtime trong một nhóm được cô lập khi kiểm tra từng nhóm.
- Registry kiểm chứng catalog đủ 144 id/số và mỗi id có factory tương ứng.

## Kiểm tra tự động

`npm run check:games` build bản production, mở từng game bằng Chromium headless qua hook `window.__BRAIN_GAME__`, kiểm tra:

- Catalog đủ 144, không trùng id/số.
- Mọi id có factory.
- Từng game mount được, có nội dung tương tác, không lỗi console/pageerror.
- Tương tác chính đầu tiên không gây lỗi.
- Rời game (dispose) rồi mở game khác không lỗi.

Kiểm tra này chứng minh game chạy được về kỹ thuật; cảm giác chơi và độ khó vẫn cần người chơi thật đánh giá.
