// Danh mục dịch vụ dùng chung cho luồng tìm thợ của Owner và hồ sơ thợ.
const SERVICE_CATALOG=[
 {name:"Điện máy & điện lạnh",icon:"❄️",sections:[
  {name:"Máy nước nóng",icon:"🚿",tasks:[["Sửa máy nước nóng","🔧"],["Bảo dưỡng máy nước nóng","🧰",1],["Lắp máy nước nóng","🪛",1]]},
  {name:"Máy giặt",icon:"🧺",tasks:[["Lắp đặt máy giặt","🧺",1],["Vệ sinh máy giặt","🧼",1],["Sửa máy giặt","🔧"]]},
  {name:"Máy lạnh (Điều hòa)",icon:"❄️",tasks:[["Tháo dỡ máy lạnh","🪛",1],["Vệ sinh máy lạnh","🧼",1],["Lắp máy lạnh","🪛",1],["Sửa máy lạnh","🔧",1],["Di dời máy lạnh","🚚",1],["Nạp gas máy lạnh","🧯",1]]},
  {name:"Tủ lạnh",icon:"🧊",tasks:[["Sửa tủ lạnh","🔧"],["Vệ sinh tủ lạnh","🧼",1]]},
  {name:"Máy sấy",icon:"🌀",tasks:[["Lắp máy sấy","🪛",1],["Vệ sinh máy sấy","🧼",1],["Sửa máy sấy","🔧"]]},
  {name:"Máy lọc nước",icon:"💧",tasks:[["Sửa máy lọc nước","🔧"],["Bảo dưỡng máy lọc nước","🧰",1],["Lắp máy lọc nước","🪛",1]]}
 ]},
 {name:"Điện dân dụng",icon:"⚡",sections:[
  {name:"Sửa chữa, bảo trì điện",icon:"🔌",tasks:[["Sửa điện","⚡"],["Sửa & thay đồ điện","🪛"],["Kiểm tra an toàn điện","🛡️",1]]},
  {name:"Thi công, lắp đặt điện",icon:"🪛",tasks:[["Lắp, thay ổ cắm","🔌",1],["Lắp, thay công tắc","🔘",1],["Lắp máy quạt điện","🌀",1],["Lắp đặt hệ thống điện","⚡",1],["Lắp, thay đèn","💡",1],["Lắp tủ điện","🔋",1]]}
 ]},
 {name:"Nước & vệ sinh",icon:"🚰",sections:[
  {name:"Xử lý sự cố nước",icon:"🚰",tasks:[["Sửa vòi nước hỏng","🚰",1],["Thông tắc bồn rửa","🪠",1],["Bồn cầu rò nước","🚽",1],["Thay vòi sen","🚿",1],["Sửa ống nước","🔧",1],["Thay vòi, van nước","🚰",1]]},
  {name:"Thiết bị vệ sinh",icon:"🚿",tasks:[["Lắp thiết bị vệ sinh","🚿"]]},
  {name:"Thi công, lắp đặt nước",icon:"🔧",tasks:[["Lắp bồn nước","🛢️"],["Sửa bồn nước","🛢️"],["Sửa máy bơm nước","🔧"],["Thi công hệ thống nước","🚰"],["Lắp máy bơm nước","🔧",1]]}
 ]},
 {name:"Chống thấm dột",icon:"🏠",sections:[
  {name:"Chống thấm trần – tường",icon:"🧱",tasks:[["Chống thấm tường","🧱"],["Chống thấm trần","🏠"]]}
 ]},
 {name:"Nhôm kính & cơ khí",icon:"⚙️",sections:[
  {name:"Cửa nhôm kính",icon:"🪟",tasks:[["Lắp cửa nhôm kính","🪛",1],["Sửa cửa nhôm kính","🔧",1],["Thay gioăng cửa nhôm kính","🔧",1],["Lắp vách nhôm kính","🪟"],["Cân chỉnh cửa nhôm","🔧",1]]},
  {name:"Cửa kính cường lực",icon:"🚪",tasks:[["Lắp cửa kính cường lực","🚪",1],["Thay kính cường lực","🪟",1],["Chỉnh cửa kính cường lực","🔧",1],["Lắp vách kính cường lực","🪟"],["Thay tay nắm cửa kính","🪛",1]]},
  {name:"Bản lề & phụ kiện",icon:"🔩",tasks:[["Thay bản lề sàn cửa kính","🔧",1],["Thay bản lề cửa nhôm","🔧",1],["Lắp khóa cửa kính","🔑",1],["Thay tay co thủy lực","🔧",1],["Sửa ray cửa lùa","🔩",1],["Thay bản lề tủ bếp","🔧",1],["Lắp bản lề bật tủ","🔩"],["Chỉnh bản lề cửa kính","🔧",1]]},
  {name:"Gia công cơ khí",icon:"⚙️",tasks:[["Hàn sắt, thép","⚙️"],["Hàn nhôm","⚙️"],["Gia công inox","🔩"],["Cắt, chấn tôn","🛠️"],["Gia công CNC","⚙️"],["Sửa chữa khung kim loại","🔧",1]]},
  {name:"Lan can & mái kính",icon:"🏗️",tasks:[["Lắp lan can kính","🪟"],["Sửa lan can kính","🔧",1],["Lắp mái kính","🏗️"],["Lắp cầu thang kính","🪟"],["Lắp khung sắt mái che","🛠️"]]}
 ]},
 {name:"Quảng cáo & in ấn",icon:"📣",sections:[
  {name:"Thiết kế quảng cáo",icon:"🎨",tasks:[["Thiết kế logo","🎨"],["Thiết kế bộ nhận diện thương hiệu","🎨"],["Thiết kế biển quảng cáo","🎨"],["Thiết kế banner, poster","🖼️"],["Thiết kế menu, catalogue","📄"]]},
  {name:"Biển bảng quảng cáo",icon:"🪧",tasks:[["Làm biển quảng cáo Alu","🪧"],["Làm biển quảng cáo Mica","🪧"],["Làm biển hộp đèn","💡"],["Sửa biển quảng cáo","🔧",1],["Lắp biển hiệu cửa hàng","🪧",1]]},
  {name:"Chữ nổi & LED",icon:"💡",tasks:[["Làm chữ nổi Mica","💡"],["Làm chữ nổi inox","🔩"],["Lắp chữ nổi LED","💡",1],["Sửa đèn LED biển quảng cáo","🔧",1],["Lắp màn hình LED quảng cáo","💡"]]},
  {name:"In ấn quảng cáo",icon:"🖨️",tasks:[["In bạt quảng cáo","🖨️"],["In decal quảng cáo","🖨️"],["In UV trên vật liệu","🖨️"],["In poster, standee","🖼️"],["In tờ rơi, namecard","📄"]]},
  {name:"Thi công quảng cáo",icon:"🛠️",tasks:[["Dán decal kính","🪟",1],["Dán quảng cáo xe","🖼️"],["Thi công khung biển quảng cáo","🛠️"],["Tháo dỡ biển quảng cáo","🔧",1],["Lắp đặt standee quảng cáo","🪧",1]]}
 ]}
];
