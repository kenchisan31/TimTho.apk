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
 ]}
];
