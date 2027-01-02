// SPDX-License-Identifier: MPL-2.0
// 西北浮岛与荷塘风柱的统一位置。地形、飞行、地图和落脚点均以米为单位。
const x=-137, y=33.5, z=-96;
export const cloudChain=Object.freeze({
  x,y,z,
  visit:Object.freeze({x:x+3.8,y,z:z+2.8,yaw:-.78,pitch:.04}),
  altVisits:Object.freeze([Object.freeze({x:x+2.5,y,z:z+4.2,yaw:-.52,pitch:.04})]),
  seat:Object.freeze({x,y,z:z+5.5,yaw:2.65,pitch:-.26})
});

function satellite(dx,dy,dz,r,clearance){
  return Object.freeze({dx,dy,dz,x:x+dx,y:y+dy,z:z+dz,r,clearance});
}
export const chainIslets=Object.freeze([
  satellite(-13.5,2.4,7.5,3.9,6.5),
  satellite(13,-2.2,-10.5,3.5,6)
]);

// 朝山谷方向的两道风环与主岛一起平移，仍沿原来的进场线。
export const chainRings=Object.freeze([
  Object.freeze({x:x+28,y:y-2,z:z+14,yaw:1.05}),
  Object.freeze({x:x+12.5,y:y+1.3,z:z+6,yaw:1.05})
]);

// 湿地栈桥末端西侧的水岸，保持观景平台与风柱石座之间的通行空间。
export const wetlandLift=Object.freeze({x:-57,z:76,radius:8.5,baseY:0,topY:38,lift:6.4});
