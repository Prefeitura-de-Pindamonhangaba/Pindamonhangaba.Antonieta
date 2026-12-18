import { createElement, type CSSProperties, type ReactNode, type SVGProps } from 'react'

type IconChild = { tag: string; attrs: Record<string, string | number> }
type IconDef = { viewBox: string; stroke: boolean; children: IconChild[] }

const defs: Record<string, IconDef> = {
  DashboardOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M924.8 385.6a446.7 446.7 0 00-96-142.4 446.7 446.7 0 00-142.4-96C631.1 123.8 572.5 112 512 112s-119.1 11.8-174.4 35.2a446.7 446.7 0 00-142.4 96 446.7 446.7 0 00-96 142.4C75.8 440.9 64 499.5 64 560c0 132.7 58.3 257.7 159.9 343.1l1.7 1.4c5.8 4.8 13.1 7.5 20.6 7.5h531.7c7.5 0 14.8-2.7 20.6-7.5l1.7-1.4C901.7 817.7 960 692.7 960 560c0-60.5-11.9-119.1-35.2-174.4zM761.4 836H262.6A371.12 371.12 0 01140 560c0-99.4 38.7-192.8 109-263 70.3-70.3 163.7-109 263-109 99.4 0 192.8 38.7 263 109 70.3 70.3 109 163.7 109 263 0 105.6-44.5 205.5-122.6 276zM623.5 421.5a8.03 8.03 0 00-11.3 0L527.7 506c-18.7-5-39.4-.2-54.1 14.5a55.95 55.95 0 000 79.2 55.95 55.95 0 0079.2 0 55.87 55.87 0 0014.5-54.1l84.5-84.5c3.1-3.1 3.1-8.2 0-11.3l-28.3-28.3zM490 320h44c4.4 0 8-3.6 8-8v-80c0-4.4-3.6-8-8-8h-44c-4.4 0-8 3.6-8 8v80c0 4.4 3.6 8 8 8zm260 218v44c0 4.4 3.6 8 8 8h80c4.4 0 8-3.6 8-8v-44c0-4.4-3.6-8-8-8h-80c-4.4 0-8 3.6-8 8zm12.7-197.2l-31.1-31.1a8.03 8.03 0 00-11.3 0l-56.6 56.6a8.03 8.03 0 000 11.3l31.1 31.1c3.1 3.1 8.2 3.1 11.3 0l56.6-56.6c3.1-3.1 3.1-8.2 0-11.3zm-458.6-31.1a8.03 8.03 0 00-11.3 0l-31.1 31.1a8.03 8.03 0 000 11.3l56.6 56.6c3.1 3.1 8.2 3.1 11.3 0l31.1-31.1c3.1-3.1 3.1-8.2 0-11.3l-56.6-56.6zM262 530h-80c-4.4 0-8 3.6-8 8v44c0 4.4 3.6 8 8 8h80c4.4 0 8-3.6 8-8v-44c0-4.4-3.6-8-8-8z"}}]},
  UserOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M858.5 763.6a374 374 0 00-80.6-119.5 375.63 375.63 0 00-119.5-80.6c-.4-.2-.8-.3-1.2-.5C719.5 518 760 444.7 760 362c0-137-111-248-248-248S264 225 264 362c0 82.7 40.5 156 102.8 201.1-.4.2-.8.3-1.2.5-44.8 18.9-85 46-119.5 80.6a375.63 375.63 0 00-80.6 119.5A371.7 371.7 0 00136 901.8a8 8 0 008 8.2h60c4.4 0 7.9-3.5 8-7.8 2-77.2 33-149.5 87.8-204.3 56.7-56.7 132-87.9 212.2-87.9s155.5 31.2 212.2 87.9C779 752.7 810 825 812 902.2c.1 4.4 3.6 7.8 8 7.8h60a8 8 0 008-8.2c-1-47.8-10.9-94.3-29.5-138.2zM512 534c-45.9 0-89.1-17.9-121.6-50.4S340 407.9 340 362c0-45.9 17.9-89.1 50.4-121.6S466.1 190 512 190s89.1 17.9 121.6 50.4S684 316.1 684 362c0 45.9-17.9 89.1-50.4 121.6S557.9 534 512 534z"}}]},
  GiftOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M880 310H732.4c13.6-21.4 21.6-46.8 21.6-74 0-76.1-61.9-138-138-138-41.4 0-78.7 18.4-104 47.4-25.3-29-62.6-47.4-104-47.4-76.1 0-138 61.9-138 138 0 27.2 7.9 52.6 21.6 74H144c-17.7 0-32 14.3-32 32v200c0 4.4 3.6 8 8 8h40v344c0 17.7 14.3 32 32 32h640c17.7 0 32-14.3 32-32V550h40c4.4 0 8-3.6 8-8V342c0-17.7-14.3-32-32-32zm-334-74c0-38.6 31.4-70 70-70s70 31.4 70 70-31.4 70-70 70h-70v-70zm-138-70c38.6 0 70 31.4 70 70v70h-70c-38.6 0-70-31.4-70-70s31.4-70 70-70zM180 482V378h298v104H180zm48 68h250v308H228V550zm568 308H546V550h250v308zm48-376H546V378h298v104z"}}]},
  InboxOutlined: {"viewBox": "0 0 1024 1024", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M885.2 446.3l-.2-.8-112.2-285.1c-5-16.1-19.9-27.2-36.8-27.2H281.2c-17 0-32.1 11.3-36.9 27.6L139.4 443l-.3.7-.2.8c-1.3 4.9-1.7 9.9-1 14.8-.1 1.6-.2 3.2-.2 4.8V830a60.9 60.9 0 0060.8 60.8h627.2c33.5 0 60.8-27.3 60.9-60.8V464.1c0-1.3 0-2.6-.1-3.7.4-4.9 0-9.6-1.3-14.1zm-295.8-43l-.3 15.7c-.8 44.9-31.8 75.1-77.1 75.1-22.1 0-41.1-7.1-54.8-20.6S436 441.2 435.6 419l-.3-15.7H229.5L309 210h399.2l81.7 193.3H589.4zm-375 76.8h157.3c24.3 57.1 76 90.8 140.4 90.8 33.7 0 65-9.4 90.3-27.2 22.2-15.6 39.5-37.4 50.7-63.6h156.5V814H214.4V480.1z"}}]},
  StockOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M904 747H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zM165.7 621.8l39.7 39.5c3.1 3.1 8.2 3.1 11.3 0l234.7-233.9 97.6 97.3a32.11 32.11 0 0045.2 0l264.2-263.2c3.1-3.1 3.1-8.2 0-11.3l-39.7-39.6a8.03 8.03 0 00-11.3 0l-235.7 235-97.7-97.3a32.11 32.11 0 00-45.2 0L165.7 610.5a7.94 7.94 0 000 11.3z"}}]},
  SettingOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M924.8 625.7l-65.5-56c3.1-19 4.7-38.4 4.7-57.8s-1.6-38.8-4.7-57.8l65.5-56a32.03 32.03 0 009.3-35.2l-.9-2.6a443.74 443.74 0 00-79.7-137.9l-1.8-2.1a32.12 32.12 0 00-35.1-9.5l-81.3 28.9c-30-24.6-63.5-44-99.7-57.6l-15.7-85a32.05 32.05 0 00-25.8-25.7l-2.7-.5c-52.1-9.4-106.9-9.4-159 0l-2.7.5a32.05 32.05 0 00-25.8 25.7l-15.8 85.4a351.86 351.86 0 00-99 57.4l-81.9-29.1a32 32 0 00-35.1 9.5l-1.8 2.1a446.02 446.02 0 00-79.7 137.9l-.9 2.6c-4.5 12.5-.8 26.5 9.3 35.2l66.3 56.6c-3.1 18.8-4.6 38-4.6 57.1 0 19.2 1.5 38.4 4.6 57.1L99 625.5a32.03 32.03 0 00-9.3 35.2l.9 2.6c18.1 50.4 44.9 96.9 79.7 137.9l1.8 2.1a32.12 32.12 0 0035.1 9.5l81.9-29.1c29.8 24.5 63.1 43.9 99 57.4l15.8 85.4a32.05 32.05 0 0025.8 25.7l2.7.5a449.4 449.4 0 00159 0l2.7-.5a32.05 32.05 0 0025.8-25.7l15.7-85a350 350 0 0099.7-57.6l81.3 28.9a32 32 0 0035.1-9.5l1.8-2.1c34.8-41.1 61.6-87.5 79.7-137.9l.9-2.6c4.5-12.3.8-26.3-9.3-35zM788.3 465.9c2.5 15.1 3.8 30.6 3.8 46.1s-1.3 31-3.8 46.1l-6.6 40.1 74.7 63.9a370.03 370.03 0 01-42.6 73.6L721 702.8l-31.4 25.8c-23.9 19.6-50.5 35-79.3 45.8l-38.1 14.3-17.9 97a377.5 377.5 0 01-85 0l-17.9-97.2-37.8-14.5c-28.5-10.8-55-26.2-78.7-45.7l-31.4-25.9-93.4 33.2c-17-22.9-31.2-47.6-42.6-73.6l75.5-64.5-6.5-40c-2.4-14.9-3.7-30.3-3.7-45.5 0-15.3 1.2-30.6 3.7-45.5l6.5-40-75.5-64.5c11.3-26.1 25.6-50.7 42.6-73.6l93.4 33.2 31.4-25.9c23.7-19.5 50.2-34.9 78.7-45.7l37.9-14.3 17.9-97.2c28.1-3.2 56.8-3.2 85 0l17.9 97 38.1 14.3c28.7 10.8 55.4 26.2 79.3 45.8l31.4 25.8 92.8-32.9c17 22.9 31.2 47.6 42.6 73.6L781.8 426l6.5 39.9zM512 326c-97.2 0-176 78.8-176 176s78.8 176 176 176 176-78.8 176-176-78.8-176-176-176zm79.2 255.2A111.6 111.6 0 01512 614c-29.9 0-58-11.7-79.2-32.8A111.6 111.6 0 01400 502c0-29.9 11.7-58 32.8-79.2C454 401.6 482.1 390 512 390c29.9 0 58 11.6 79.2 32.8A111.6 111.6 0 01624 502c0 29.9-11.7 58-32.8 79.2z"}}]},
  LogoutOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M868 732h-70.3c-4.8 0-9.3 2.1-12.3 5.8-7 8.5-14.5 16.7-22.4 24.5a353.84 353.84 0 01-112.7 75.9A352.8 352.8 0 01512.4 866c-47.9 0-94.3-9.4-137.9-27.8a353.84 353.84 0 01-112.7-75.9 353.28 353.28 0 01-76-112.5C167.3 606.2 158 559.9 158 512s9.4-94.2 27.8-137.8c17.8-42.1 43.4-80 76-112.5s70.5-58.1 112.7-75.9c43.6-18.4 90-27.8 137.9-27.8 47.9 0 94.3 9.3 137.9 27.8 42.2 17.8 80.1 43.4 112.7 75.9 7.9 7.9 15.3 16.1 22.4 24.5 3 3.7 7.6 5.8 12.3 5.8H868c6.3 0 10.2-7 6.7-12.3C798 160.5 663.8 81.6 511.3 82 271.7 82.6 79.6 277.1 82 516.4 84.4 751.9 276.2 942 512.4 942c152.1 0 285.7-78.8 362.3-197.7 3.4-5.3-.4-12.3-6.7-12.3zm88.9-226.3L815 393.7c-5.3-4.2-13-.4-13 6.3v76H488c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h314v76c0 6.7 7.8 10.5 13 6.3l141.9-112a8 8 0 000-12.6z"}}]},
  BarChartOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M888 792H200V168c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v688c0 4.4 3.6 8 8 8h752c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm-600-80h56c4.4 0 8-3.6 8-8V560c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v144c0 4.4 3.6 8 8 8zm152 0h56c4.4 0 8-3.6 8-8V384c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v320c0 4.4 3.6 8 8 8zm152 0h56c4.4 0 8-3.6 8-8V462c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v242c0 4.4 3.6 8 8 8zm152 0h56c4.4 0 8-3.6 8-8V304c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v400c0 4.4 3.6 8 8 8z"}}]},
  PlusOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M482 152h60q8 0 8 8v704q0 8-8 8h-60q-8 0-8-8V160q0-8 8-8z"}}, {"tag": "path", "attrs": {"d": "M192 474h672q8 0 8 8v60q0 8-8 8H160q-8 0-8-8v-60q0-8 8-8z"}}]},
  UserAddOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M678.3 642.4c24.2-13 51.9-20.4 81.4-20.4h.1c3 0 4.4-3.6 2.2-5.6a371.67 371.67 0 00-103.7-65.8c-.4-.2-.8-.3-1.2-.5C719.2 505 759.6 431.7 759.6 349c0-137-110.8-248-247.5-248S264.7 212 264.7 349c0 82.7 40.4 156 102.6 201.1-.4.2-.8.3-1.2.5-44.7 18.9-84.8 46-119.3 80.6a373.42 373.42 0 00-80.4 119.5A373.6 373.6 0 00137 888.8a8 8 0 008 8.2h59.9c4.3 0 7.9-3.5 8-7.8 2-77.2 32.9-149.5 87.6-204.3C357 628.2 432.2 597 512.2 597c56.7 0 111.1 15.7 158 45.1a8.1 8.1 0 008.1.3zM512.2 521c-45.8 0-88.9-17.9-121.4-50.4A171.2 171.2 0 01340.5 349c0-45.9 17.9-89.1 50.3-121.6S466.3 177 512.2 177s88.9 17.9 121.4 50.4A171.2 171.2 0 01683.9 349c0 45.9-17.9 89.1-50.3 121.6C601.1 503.1 558 521 512.2 521zM880 759h-84v-84c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v84h-84c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h84v84c0 4.4 3.6 8 8 8h56c4.4 0 8-3.6 8-8v-84h84c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8z"}}]},
  MenuFoldOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M408 442h480c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8H408c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8zm-8 204c0 4.4 3.6 8 8 8h480c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8H408c-4.4 0-8 3.6-8 8v56zm504-486H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm0 632H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zM115.4 518.9L271.7 642c5.8 4.6 14.4.5 14.4-6.9V388.9c0-7.4-8.5-11.5-14.4-6.9L115.4 505.1a8.74 8.74 0 000 13.8z"}}]},
  MenuUnfoldOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M408 442h480c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8H408c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8zm-8 204c0 4.4 3.6 8 8 8h480c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8H408c-4.4 0-8 3.6-8 8v56zm504-486H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm0 632H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zM142.4 642.1L298.7 519a8.84 8.84 0 000-13.9L142.4 381.9c-5.8-4.6-14.4-.5-14.4 6.9v246.3a8.9 8.9 0 0014.4 7z"}}]},
  SearchOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M909.6 854.5L649.9 594.8C690.2 542.7 712 479 712 412c0-80.2-31.3-155.4-87.9-212.1-56.6-56.7-132-87.9-212.1-87.9s-155.5 31.3-212.1 87.9C143.2 256.5 112 331.8 112 412c0 80.1 31.3 155.5 87.9 212.1C256.5 680.8 331.8 712 412 712c67 0 130.6-21.8 182.7-62l259.7 259.6a8.2 8.2 0 0011.6 0l43.6-43.5a8.2 8.2 0 000-11.6zM570.4 570.4C528 612.7 471.8 636 412 636s-116-23.3-158.4-65.6C211.3 528 188 471.8 188 412s23.3-116.1 65.6-158.4C296 211.3 352.2 188 412 188s116.1 23.2 158.4 65.6S636 352.2 636 412s-23.3 116.1-65.6 158.4z"}}]},
  MailOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M928 160H96c-17.7 0-32 14.3-32 32v640c0 17.7 14.3 32 32 32h832c17.7 0 32-14.3 32-32V192c0-17.7-14.3-32-32-32zm-40 110.8V792H136V270.8l-27.6-21.5 39.3-50.5 42.8 33.3h643.1l42.8-33.3 39.3 50.5-27.7 21.5zM833.6 232L512 482 190.4 232l-42.8-33.3-39.3 50.5 27.6 21.5 341.6 265.6a55.99 55.99 0 0068.7 0L888 270.8l27.6-21.5-39.3-50.5-42.7 33.2z"}}]},
  LockOutlined: {"viewBox": "64 64 896 896", "stroke": false, "children": [{"tag": "path", "attrs": {"d": "M832 464h-68V240c0-70.7-57.3-128-128-128H388c-70.7 0-128 57.3-128 128v224h-68c-17.7 0-32 14.3-32 32v384c0 17.7 14.3 32 32 32h640c17.7 0 32-14.3 32-32V496c0-17.7-14.3-32-32-32zM332 240c0-30.9 25.1-56 56-56h248c30.9 0 56 25.1 56 56v224H332V240zm460 600H232V536h560v304zM484 701v53c0 4.4 3.6 8 8 8h40c4.4 0 8-3.6 8-8v-53a48.01 48.01 0 10-56 0z"}}]},
  IconSearch: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"}}, {"tag": "path", "attrs": {"d": "M21 21l-6 -6"}}]},
  IconPlus: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M12 5l0 14"}}, {"tag": "path", "attrs": {"d": "M5 12l14 0"}}]},
  IconUserPlus: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0"}}, {"tag": "path", "attrs": {"d": "M16 19h6"}}, {"tag": "path", "attrs": {"d": "M19 16v6"}}, {"tag": "path", "attrs": {"d": "M6 21v-2a4 4 0 0 1 4 -4h4"}}]},
  IconFilter: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227z"}}]},
  IconRefresh: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"}}, {"tag": "path", "attrs": {"d": "M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"}}]},
  IconEdit: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1"}}, {"tag": "path", "attrs": {"d": "M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415z"}}, {"tag": "path", "attrs": {"d": "M16 5l3 3"}}]},
  IconTrash: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M4 7l16 0"}}, {"tag": "path", "attrs": {"d": "M10 11l0 6"}}, {"tag": "path", "attrs": {"d": "M14 11l0 6"}}, {"tag": "path", "attrs": {"d": "M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"}}, {"tag": "path", "attrs": {"d": "M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"}}]},
  IconFileText: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M14 3v4a1 1 0 0 0 1 1h4"}}, {"tag": "path", "attrs": {"d": "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"}}, {"tag": "path", "attrs": {"d": "M9 9l1 0"}}, {"tag": "path", "attrs": {"d": "M9 13l6 0"}}, {"tag": "path", "attrs": {"d": "M9 17l6 0"}}]},
  IconFileSpreadsheet: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M14 3v4a1 1 0 0 0 1 1h4"}}, {"tag": "path", "attrs": {"d": "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"}}, {"tag": "path", "attrs": {"d": "M8 11h8v7h-8z"}}, {"tag": "path", "attrs": {"d": "M8 15h8"}}, {"tag": "path", "attrs": {"d": "M11 11v7"}}]},
  IconFileTypePdf: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M14 3v4a1 1 0 0 0 1 1h4"}}, {"tag": "path", "attrs": {"d": "M5 12v-7a2 2 0 0 1 2 -2h7l5 5v4"}}, {"tag": "path", "attrs": {"d": "M5 18h1.5a1.5 1.5 0 0 0 0 -3h-1.5v6"}}, {"tag": "path", "attrs": {"d": "M17 18h2"}}, {"tag": "path", "attrs": {"d": "M20 15h-3v6"}}, {"tag": "path", "attrs": {"d": "M11 15v6h1a2 2 0 0 0 2 -2v-2a2 2 0 0 0 -2 -2h-1z"}}]},
  IconChevronLeft: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M15 6l-6 6l6 6"}}]},
  IconChevronRight: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M9 6l6 6l-6 6"}}]},
  IconChevronsLeft: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M11 7l-5 5l5 5"}}, {"tag": "path", "attrs": {"d": "M17 7l-5 5l5 5"}}]},
  IconChevronsRight: {"viewBox": "0 0 24 24", "stroke": true, "children": [{"tag": "path", "attrs": {"d": "M7 7l5 5l-5 5"}}, {"tag": "path", "attrs": {"d": "M13 7l5 5l-5 5"}}]},
}

function renderChild(child: IconChild, index: number): ReactNode {
  return createElement(child.tag, { key: index, ...child.attrs })
}

function SvgIcon({ name, size = 16, className, style, ...rest }: { name: string; size?: number; className?: string; style?: CSSProperties } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  const def = defs[name]
  if (!def) return null
  const common = {
    width: size,
    height: size,
    viewBox: def.viewBox,
    className: ['app-icon', className].filter(Boolean).join(' '),
    style,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  }
  if (def.stroke) {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
        {def.children.map(renderChild)}
      </svg>
    )
  }
  return (
    <svg {...common} fill="currentColor">
      {def.children.map(renderChild)}
    </svg>
  )
}

type IconProps = { size?: number; className?: string; style?: CSSProperties }
export function DashboardOutlined(props: IconProps) { return <SvgIcon name="DashboardOutlined" {...props} /> }
export function UserOutlined(props: IconProps) { return <SvgIcon name="UserOutlined" {...props} /> }
export function GiftOutlined(props: IconProps) { return <SvgIcon name="GiftOutlined" {...props} /> }
export function InboxOutlined(props: IconProps) { return <SvgIcon name="InboxOutlined" {...props} /> }
export function StockOutlined(props: IconProps) { return <SvgIcon name="StockOutlined" {...props} /> }
export function SettingOutlined(props: IconProps) { return <SvgIcon name="SettingOutlined" {...props} /> }
export function LogoutOutlined(props: IconProps) { return <SvgIcon name="LogoutOutlined" {...props} /> }
export function BarChartOutlined(props: IconProps) { return <SvgIcon name="BarChartOutlined" {...props} /> }
export function PlusOutlined(props: IconProps) { return <SvgIcon name="PlusOutlined" {...props} /> }
export function UserAddOutlined(props: IconProps) { return <SvgIcon name="UserAddOutlined" {...props} /> }
export function MenuFoldOutlined(props: IconProps) { return <SvgIcon name="MenuFoldOutlined" {...props} /> }
export function MenuUnfoldOutlined(props: IconProps) { return <SvgIcon name="MenuUnfoldOutlined" {...props} /> }
export function SearchOutlined(props: IconProps) { return <SvgIcon name="SearchOutlined" {...props} /> }
export function MailOutlined(props: IconProps) { return <SvgIcon name="MailOutlined" {...props} /> }
export function LockOutlined(props: IconProps) { return <SvgIcon name="LockOutlined" {...props} /> }
export function IconSearch(props: IconProps) { return <SvgIcon name="IconSearch" {...props} /> }
export function IconPlus(props: IconProps) { return <SvgIcon name="IconPlus" {...props} /> }
export function IconUserPlus(props: IconProps) { return <SvgIcon name="IconUserPlus" {...props} /> }
export function IconFilter(props: IconProps) { return <SvgIcon name="IconFilter" {...props} /> }
export function IconRefresh(props: IconProps) { return <SvgIcon name="IconRefresh" {...props} /> }
export function IconEdit(props: IconProps) { return <SvgIcon name="IconEdit" {...props} /> }
export function IconTrash(props: IconProps) { return <SvgIcon name="IconTrash" {...props} /> }
export function IconFileText(props: IconProps) { return <SvgIcon name="IconFileText" {...props} /> }
export function IconFileSpreadsheet(props: IconProps) { return <SvgIcon name="IconFileSpreadsheet" {...props} /> }
export function IconFileTypePdf(props: IconProps) { return <SvgIcon name="IconFileTypePdf" {...props} /> }
export function IconChevronLeft(props: IconProps) { return <SvgIcon name="IconChevronLeft" {...props} /> }
export function IconChevronRight(props: IconProps) { return <SvgIcon name="IconChevronRight" {...props} /> }
export function IconChevronsLeft(props: IconProps) { return <SvgIcon name="IconChevronsLeft" {...props} /> }
export function IconChevronsRight(props: IconProps) { return <SvgIcon name="IconChevronsRight" {...props} /> }
