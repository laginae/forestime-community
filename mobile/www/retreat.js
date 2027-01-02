// Forestime code: SPDX-License-Identifier: MPL-2.0. Three.js: MIT, see three-LICENSE.txt.
var ForestRetreat=(()=>{var Go=Object.defineProperty;var Qd=Object.getOwnPropertyDescriptor;var ep=Object.getOwnPropertyNames;var tp=Object.prototype.hasOwnProperty;var np=(n,e)=>{for(var t in e)Go(n,t,{get:e[t],enumerable:!0})},ip=(n,e,t,i)=>{if(e&&typeof e=="object"||typeof e=="function")for(let r of ep(e))!tp.call(n,r)&&r!==t&&Go(n,r,{get:()=>e[r],enumerable:!(i=Qd(e,r))||i.enumerable});return n};var rp=n=>ip(Go({},"__esModule",{value:!0}),n);var Qm={};np(Qm,{readingVoice:()=>Xd,start:()=>$m});/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var Nh=0,Rl=1,Fh=2;var Pl=1,Oh=2,An=3,Ni=0,zt=1,tt=2,mi=0,Fi=1,Qt=2,Il=3,Ll=4,Bh=5,yr=100,kh=101,zh=102,Gh=103,Vh=104,Hh=200,Wh=201,jh=202,Xh=203,qh=204,Yh=205,Zh=206,Jh=207,Kh=208,$h=209,Qh=210,eu=211,tu=212,nu=213,iu=214,Ka=0,$a=1,Qa=2,xs=3,eo=4,to=5,no=6,io=7,ru=0,su=1,au=2,Zn=0,ou=1,lu=2,cu=3,hu=4,uu=5,du=6,pu=7;var Dl=300,Mr=301,Oi=302,ro=303,so=304,_s=306,ha=1e3,or=1001,ua=1002,bn=1003,fu=1004;var ys=1005;var Sn=1006,ao=1007;var Bi=1008;var Cn=1009,Ul=1010,Nl=1011,br=1012,oo=1013,ki=1014,Rn=1015,Sr=1016,lo=1017,co=1018,Tr=1020,Fl=35902,Ol=35899,mu=1021,gu=1022,fn=1023,Ms=1026,bs=1027,Bl=1028,ho=1029,vu=1030,kl=1031;var zl=1033,uo=33776,po=33777,fo=33778,mo=33779,Gl=35840,Vl=35841,Hl=35842,Wl=35843,jl=36196,Xl=37492,ql=37496,Yl=37808,Zl=37809,Jl=37810,Kl=37811,$l=37812,Ql=37813,ec=37814,tc=37815,nc=37816,ic=37817,rc=37818,sc=37819,ac=37820,oc=37821,lc=36492,cc=36494,hc=36495,uc=36283,dc=36284,pc=36285,fc=36286;var qr=2300,da=2301,la=2302,vl=2400,xl=2401,_l=2402;var xu=3201;var _u=0,yu=1,zi="",et="srgb",Pi="srgb-linear",Yr="linear",$e="srgb";var Ri=7680;var Mu=512,bu=513,Su=514,mc=515,Tu=516,wu=517,Eu=518,Au=519,yl=35044;var gc="300 es",Wn=2e3,Zr=2001;var jn=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i!==void 0&&i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let r=i[e];if(r!==void 0){let s=r.indexOf(t);s!==-1&&r.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let r=i.slice(0);for(let s=0,a=r.length;s<a;s++)r[s].call(this,e);e.target=null}}},It=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var ca=Math.PI/180,pa=180/Math.PI;function wr(){let n=4294967295*Math.random()|0,e=4294967295*Math.random()|0,t=4294967295*Math.random()|0,i=4294967295*Math.random()|0;return(It[255&n]+It[n>>8&255]+It[n>>16&255]+It[n>>24&255]+"-"+It[255&e]+It[e>>8&255]+"-"+It[e>>16&15|64]+It[e>>24&255]+"-"+It[63&t|128]+It[t>>8&255]+"-"+It[t>>16&255]+It[t>>24&255]+It[255&i]+It[i>>8&255]+It[i>>16&255]+It[i>>24&255]).toLowerCase()}function He(n,e,t){return Math.max(e,Math.min(t,n))}function sp(n,e){return(n%e+e)%e}function Vo(n,e,t){return(1-t)*n+t*e}function Br(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return n/4294967295;case Uint16Array:return n/65535;case Uint8Array:return n/255;case Int32Array:return Math.max(n/2147483647,-1);case Int16Array:return Math.max(n/32767,-1);case Int8Array:return Math.max(n/127,-1);default:throw new Error("Invalid component type.")}}function Ht(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return Math.round(4294967295*n);case Uint16Array:return Math.round(65535*n);case Uint8Array:return Math.round(255*n);case Int32Array:return Math.round(2147483647*n);case Int16Array:return Math.round(32767*n);case Int8Array:return Math.round(127*n);default:throw new Error("Invalid component type.")}}var ue=class n{constructor(e=0,t=0){n.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,r=e.elements;return this.x=r[0]*t+r[3]*i+r[6],this.y=r[1]*t+r[4]*i+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(He(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),r=Math.sin(t),s=this.x-e.x,a=this.y-e.y;return this.x=s*i-a*r+e.x,this.y=s*r+a*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Dt=class{constructor(e=0,t=0,i=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=r}static slerpFlat(e,t,i,r,s,a,l){let c=i[r+0],o=i[r+1],h=i[r+2],d=i[r+3],u=s[a+0],p=s[a+1],f=s[a+2],v=s[a+3];if(l===0)return e[t+0]=c,e[t+1]=o,e[t+2]=h,void(e[t+3]=d);if(l===1)return e[t+0]=u,e[t+1]=p,e[t+2]=f,void(e[t+3]=v);if(d!==v||c!==u||o!==p||h!==f){let m=1-l,g=c*u+o*p+h*f+d*v,x=g>=0?1:-1,y=1-g*g;if(y>Number.EPSILON){let A=Math.sqrt(y),S=Math.atan2(A,g*x);m=Math.sin(m*S)/A,l=Math.sin(l*S)/A}let M=l*x;if(c=c*m+u*M,o=o*m+p*M,h=h*m+f*M,d=d*m+v*M,m===1-l){let A=1/Math.sqrt(c*c+o*o+h*h+d*d);c*=A,o*=A,h*=A,d*=A}}e[t]=c,e[t+1]=o,e[t+2]=h,e[t+3]=d}static multiplyQuaternionsFlat(e,t,i,r,s,a){let l=i[r],c=i[r+1],o=i[r+2],h=i[r+3],d=s[a],u=s[a+1],p=s[a+2],f=s[a+3];return e[t]=l*f+h*d+c*p-o*u,e[t+1]=c*f+h*u+o*d-l*p,e[t+2]=o*f+h*p+l*u-c*d,e[t+3]=h*f-l*d-c*u-o*p,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,r){return this._x=e,this._y=t,this._z=i,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,r=e._y,s=e._z,a=e._order,l=Math.cos,c=Math.sin,o=l(i/2),h=l(r/2),d=l(s/2),u=c(i/2),p=c(r/2),f=c(s/2);switch(a){case"XYZ":this._x=u*h*d+o*p*f,this._y=o*p*d-u*h*f,this._z=o*h*f+u*p*d,this._w=o*h*d-u*p*f;break;case"YXZ":this._x=u*h*d+o*p*f,this._y=o*p*d-u*h*f,this._z=o*h*f-u*p*d,this._w=o*h*d+u*p*f;break;case"ZXY":this._x=u*h*d-o*p*f,this._y=o*p*d+u*h*f,this._z=o*h*f+u*p*d,this._w=o*h*d-u*p*f;break;case"ZYX":this._x=u*h*d-o*p*f,this._y=o*p*d+u*h*f,this._z=o*h*f-u*p*d,this._w=o*h*d+u*p*f;break;case"YZX":this._x=u*h*d+o*p*f,this._y=o*p*d+u*h*f,this._z=o*h*f-u*p*d,this._w=o*h*d-u*p*f;break;case"XZY":this._x=u*h*d-o*p*f,this._y=o*p*d-u*h*f,this._z=o*h*f+u*p*d,this._w=o*h*d+u*p*f;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,r=Math.sin(i);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],r=t[4],s=t[8],a=t[1],l=t[5],c=t[9],o=t[2],h=t[6],d=t[10],u=i+l+d;if(u>0){let p=.5/Math.sqrt(u+1);this._w=.25/p,this._x=(h-c)*p,this._y=(s-o)*p,this._z=(a-r)*p}else if(i>l&&i>d){let p=2*Math.sqrt(1+i-l-d);this._w=(h-c)/p,this._x=.25*p,this._y=(r+a)/p,this._z=(s+o)/p}else if(l>d){let p=2*Math.sqrt(1+l-i-d);this._w=(s-o)/p,this._x=(r+a)/p,this._y=.25*p,this._z=(c+h)/p}else{let p=2*Math.sqrt(1+d-i-l);this._w=(a-r)/p,this._x=(s+o)/p,this._y=(c+h)/p,this._z=.25*p}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(He(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let r=Math.min(1,t/i);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,r=e._y,s=e._z,a=e._w,l=t._x,c=t._y,o=t._z,h=t._w;return this._x=i*h+a*l+r*o-s*c,this._y=r*h+a*c+s*l-i*o,this._z=s*h+a*o+i*c-r*l,this._w=a*h-i*l-r*c-s*o,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let i=this._x,r=this._y,s=this._z,a=this._w,l=a*e._w+i*e._x+r*e._y+s*e._z;if(l<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,l=-l):this.copy(e),l>=1)return this._w=a,this._x=i,this._y=r,this._z=s,this;let c=1-l*l;if(c<=Number.EPSILON){let p=1-t;return this._w=p*a+t*this._w,this._x=p*i+t*this._x,this._y=p*r+t*this._y,this._z=p*s+t*this._z,this.normalize(),this}let o=Math.sqrt(c),h=Math.atan2(o,l),d=Math.sin((1-t)*h)/o,u=Math.sin(t*h)/o;return this._w=a*d+this._w*u,this._x=i*d+this._x*u,this._y=r*d+this._y*u,this._z=s*d+this._z*u,this._onChangeCallback(),this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),r=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(r*Math.sin(e),r*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},D=class n{constructor(e=0,t=0,i=0){n.prototype.isVector3=!0,this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(sh.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(sh.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6]*r,this.y=s[1]*t+s[4]*i+s[7]*r,this.z=s[2]*t+s[5]*i+s[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,r=this.z,s=e.elements,a=1/(s[3]*t+s[7]*i+s[11]*r+s[15]);return this.x=(s[0]*t+s[4]*i+s[8]*r+s[12])*a,this.y=(s[1]*t+s[5]*i+s[9]*r+s[13])*a,this.z=(s[2]*t+s[6]*i+s[10]*r+s[14])*a,this}applyQuaternion(e){let t=this.x,i=this.y,r=this.z,s=e.x,a=e.y,l=e.z,c=e.w,o=2*(a*r-l*i),h=2*(l*t-s*r),d=2*(s*i-a*t);return this.x=t+c*o+a*d-l*h,this.y=i+c*h+l*o-s*d,this.z=r+c*d+s*h-a*o,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[4]*i+s[8]*r,this.y=s[1]*t+s[5]*i+s[9]*r,this.z=s[2]*t+s[6]*i+s[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this.z=He(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this.z=He(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,r=e.y,s=e.z,a=t.x,l=t.y,c=t.z;return this.x=r*c-s*l,this.y=s*a-i*c,this.z=i*l-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Ho.copy(this).projectOnVector(e),this.sub(Ho)}reflect(e){return this.sub(Ho.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(He(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,r=this.z-e.z;return t*t+i*i+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let r=Math.sin(t)*e;return this.x=r*Math.sin(i),this.y=Math.cos(t)*e,this.z=r*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,4*t)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,3*t)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=2*Math.random()-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Ho=new D,sh=new Dt,Oe=class n{constructor(e,t,i,r,s,a,l,c,o){n.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,r,s,a,l,c,o)}set(e,t,i,r,s,a,l,c,o){let h=this.elements;return h[0]=e,h[1]=r,h[2]=l,h[3]=t,h[4]=s,h[5]=c,h[6]=i,h[7]=a,h[8]=o,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,r=t.elements,s=this.elements,a=i[0],l=i[3],c=i[6],o=i[1],h=i[4],d=i[7],u=i[2],p=i[5],f=i[8],v=r[0],m=r[3],g=r[6],x=r[1],y=r[4],M=r[7],A=r[2],S=r[5],R=r[8];return s[0]=a*v+l*x+c*A,s[3]=a*m+l*y+c*S,s[6]=a*g+l*M+c*R,s[1]=o*v+h*x+d*A,s[4]=o*m+h*y+d*S,s[7]=o*g+h*M+d*R,s[2]=u*v+p*x+f*A,s[5]=u*m+p*y+f*S,s[8]=u*g+p*M+f*R,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],r=e[2],s=e[3],a=e[4],l=e[5],c=e[6],o=e[7],h=e[8];return t*a*h-t*l*o-i*s*h+i*l*c+r*s*o-r*a*c}invert(){let e=this.elements,t=e[0],i=e[1],r=e[2],s=e[3],a=e[4],l=e[5],c=e[6],o=e[7],h=e[8],d=h*a-l*o,u=l*c-h*s,p=o*s-a*c,f=t*d+i*u+r*p;if(f===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/f;return e[0]=d*v,e[1]=(r*o-h*i)*v,e[2]=(l*i-r*a)*v,e[3]=u*v,e[4]=(h*t-r*c)*v,e[5]=(r*s-l*t)*v,e[6]=p*v,e[7]=(i*c-o*t)*v,e[8]=(a*t-i*s)*v,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,r,s,a,l){let c=Math.cos(s),o=Math.sin(s);return this.set(i*c,i*o,-i*(c*a+o*l)+a+e,-r*o,r*c,-r*(-o*a+c*l)+l+t,0,0,1),this}scale(e,t){return this.premultiply(Wo.makeScale(e,t)),this}rotate(e){return this.premultiply(Wo.makeRotation(-e)),this}translate(e,t){return this.premultiply(Wo.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let r=0;r<9;r++)if(t[r]!==i[r])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Wo=new Oe;function vc(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function Jr(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function Cu(){let n=Jr("canvas");return n.style.display="block",n}var ah={};function lr(n){n in ah||(ah[n]=!0,console.warn(n))}function Ru(n,e,t){return new Promise(function(i,r){setTimeout(function s(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:r();break;case n.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:i()}},t)})}var oh=new Oe().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),lh=new Oe().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function ap(){let n={enabled:!0,workingColorSpace:Pi,spaces:{},convert:function(r,s,a){return this.enabled!==!1&&s!==a&&s&&a&&(this.spaces[s].transfer===$e&&(r.r=Hn(r.r),r.g=Hn(r.g),r.b=Hn(r.b)),this.spaces[s].primaries!==this.spaces[a].primaries&&(r.applyMatrix3(this.spaces[s].toXYZ),r.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===$e&&(r.r=ar(r.r),r.g=ar(r.g),r.b=ar(r.b))),r},workingToColorSpace:function(r,s){return this.convert(r,this.workingColorSpace,s)},colorSpaceToWorking:function(r,s){return this.convert(r,s,this.workingColorSpace)},getPrimaries:function(r){return this.spaces[r].primaries},getTransfer:function(r){return r===""?Yr:this.spaces[r].transfer},getToneMappingMode:function(r){return this.spaces[r].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(r,s=this.workingColorSpace){return r.fromArray(this.spaces[s].luminanceCoefficients)},define:function(r){Object.assign(this.spaces,r)},_getMatrix:function(r,s,a){return r.copy(this.spaces[s].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(r){return this.spaces[r].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(r=this.workingColorSpace){return this.spaces[r].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(r,s){return lr("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),n.workingToColorSpace(r,s)},toWorkingColorSpace:function(r,s){return lr("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),n.colorSpaceToWorking(r,s)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[Pi]:{primaries:e,whitePoint:i,transfer:Yr,toXYZ:oh,fromXYZ:lh,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:et},outputColorSpaceConfig:{drawingBufferColorSpace:et}},[et]:{primaries:e,whitePoint:i,transfer:$e,toXYZ:oh,fromXYZ:lh,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:et}}}),n}var Ze=ap();function Hn(n){return n<.04045?.0773993808*n:Math.pow(.9478672986*n+.0521327014,2.4)}function ar(n){return n<.0031308?12.92*n:1.055*Math.pow(n,.41666)-.055}var Zi,fa=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{Zi===void 0&&(Zi=Jr("canvas")),Zi.width=e.width,Zi.height=e.height;let r=Zi.getContext("2d");e instanceof ImageData?r.putImageData(e,0,0):r.drawImage(e,0,0,e.width,e.height),i=Zi}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Jr("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let r=i.getImageData(0,0,e.width,e.height),s=r.data;for(let a=0;a<s.length;a++)s[a]=255*Hn(s[a]/255);return i.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(255*Hn(t[i]/255)):t[i]=Hn(t[i]);return{data:t,width:e.width,height:e.height}}return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},op=0,cr=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:op++}),this.uuid=wr(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):t instanceof VideoFrame?e.set(t.displayHeight,t.displayWidth,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},r=this.data;if(r!==null){let s;if(Array.isArray(r)){s=[];for(let a=0,l=r.length;a<l;a++)r[a].isDataTexture?s.push(jo(r[a].image)):s.push(jo(r[a]))}else s=jo(r);i.url=s}return t||(e.images[this.uuid]=i),i}};function jo(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?fa.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var lp=0,Xo=new D,Wt=class n extends jn{constructor(e=n.DEFAULT_IMAGE,t=n.DEFAULT_MAPPING,i=1001,r=1001,s=1006,a=1008,l=1023,c=1009,o=n.DEFAULT_ANISOTROPY,h=""){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:lp++}),this.uuid=wr(),this.name="",this.source=new cr(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=r,this.magFilter=s,this.minFilter=a,this.anisotropy=o,this.format=l,this.internalFormat=null,this.type=c,this.offset=new ue(0,0),this.repeat=new ue(1,1),this.center=new ue(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Oe,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(Xo).x}get height(){return this.source.getSize(Xo).y}get depth(){return this.source.getSize(Xo).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r!==void 0?r&&i&&r.isVector2&&i.isVector2||r&&i&&r.isVector3&&i.isVector3||r&&i&&r.isMatrix3&&i.isMatrix3?r.copy(i):this[t]=i:console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`)}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Dl)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case ha:e.x=e.x-Math.floor(e.x);break;case or:e.x=e.x<0?0:1;break;case ua:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case ha:e.y=e.y-Math.floor(e.y);break;case or:e.y=e.y<0?0:1;break;case ua:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Wt.DEFAULT_IMAGE=null,Wt.DEFAULT_MAPPING=Dl,Wt.DEFAULT_ANISOTROPY=1;var Ke=class n{constructor(e=0,t=0,i=0,r=1){n.prototype.isVector4=!0,this.x=e,this.y=t,this.z=i,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,r){return this.x=e,this.y=t,this.z=i,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,r=this.z,s=this.w,a=e.elements;return this.x=a[0]*t+a[4]*i+a[8]*r+a[12]*s,this.y=a[1]*t+a[5]*i+a[9]*r+a[13]*s,this.z=a[2]*t+a[6]*i+a[10]*r+a[14]*s,this.w=a[3]*t+a[7]*i+a[11]*r+a[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,r,s,c=e.elements,o=c[0],h=c[4],d=c[8],u=c[1],p=c[5],f=c[9],v=c[2],m=c[6],g=c[10];if(Math.abs(h-u)<.01&&Math.abs(d-v)<.01&&Math.abs(f-m)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+v)<.1&&Math.abs(f+m)<.1&&Math.abs(o+p+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let y=(o+1)/2,M=(p+1)/2,A=(g+1)/2,S=(h+u)/4,R=(d+v)/4,L=(f+m)/4;return y>M&&y>A?y<.01?(i=0,r=.707106781,s=.707106781):(i=Math.sqrt(y),r=S/i,s=R/i):M>A?M<.01?(i=.707106781,r=0,s=.707106781):(r=Math.sqrt(M),i=S/r,s=L/r):A<.01?(i=.707106781,r=.707106781,s=0):(s=Math.sqrt(A),i=R/s,r=L/s),this.set(i,r,s,t),this}let x=Math.sqrt((m-f)*(m-f)+(d-v)*(d-v)+(u-h)*(u-h));return Math.abs(x)<.001&&(x=1),this.x=(m-f)/x,this.y=(d-v)/x,this.z=(u-h)/x,this.w=Math.acos((o+p+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this.z=He(this.z,e.z,t.z),this.w=He(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this.z=He(this.z,e,t),this.w=He(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},ma=class extends jn{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Sn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new Ke(0,0,e,t),this.scissorTest=!1,this.viewport=new Ke(0,0,e,t);let r={width:e,height:t,depth:i.depth},s=new Wt(r);this.textures=[];let a=i.count;for(let l=0;l<a;l++)this.textures[l]=s.clone(),this.textures[l].isRenderTargetTexture=!0,this.textures[l].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview}_setTextureOptions(e={}){let t={minFilter:Sn,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let r=0,s=this.textures.length;r<s;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=i,this.textures[r].isArrayTexture=this.textures[r].image.depth>1;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let r=Object.assign({},e.textures[t].image);this.textures[t].source=new cr(r)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},Tn=class extends ma{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},Kr=class extends Wt{constructor(e=null,t=1,i=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:r},this.magFilter=bn,this.minFilter=bn,this.wrapR=or,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var ga=class extends Wt{constructor(e=null,t=1,i=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:r},this.magFilter=bn,this.minFilter=bn,this.wrapR=or,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var rn=class{constructor(e=new D(1/0,1/0,1/0),t=new D(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(un.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(un.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=un.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let s=i.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let a=0,l=s.count;a<l;a++)e.isMesh===!0?e.getVertexPosition(a,un):un.fromBufferAttribute(s,a),un.applyMatrix4(e.matrixWorld),this.expandByPoint(un);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Fs.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Fs.copy(i.boundingBox)),Fs.applyMatrix4(e.matrixWorld),this.union(Fs)}let r=e.children;for(let s=0,a=r.length;s<a;s++)this.expandByObject(r[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,un),un.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(kr),Os.subVectors(this.max,kr),Ji.subVectors(e.a,kr),Ki.subVectors(e.b,kr),$i.subVectors(e.c,kr),ni.subVectors(Ki,Ji),ii.subVectors($i,Ki),wi.subVectors(Ji,$i);let t=[0,-ni.z,ni.y,0,-ii.z,ii.y,0,-wi.z,wi.y,ni.z,0,-ni.x,ii.z,0,-ii.x,wi.z,0,-wi.x,-ni.y,ni.x,0,-ii.y,ii.x,0,-wi.y,wi.x,0];return!!qo(t,Ji,Ki,$i,Os)&&(t=[1,0,0,0,1,0,0,0,1],!!qo(t,Ji,Ki,$i,Os)&&(Bs.crossVectors(ni,ii),t=[Bs.x,Bs.y,Bs.z],qo(t,Ji,Ki,$i,Os)))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,un).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=.5*this.getSize(un).length()),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(On[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),On[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),On[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),On[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),On[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),On[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),On[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),On[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(On)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},On=[new D,new D,new D,new D,new D,new D,new D,new D],un=new D,Fs=new rn,Ji=new D,Ki=new D,$i=new D,ni=new D,ii=new D,wi=new D,kr=new D,Os=new D,Bs=new D,Ei=new D;function qo(n,e,t,i,r){for(let s=0,a=n.length-3;s<=a;s+=3){Ei.fromArray(n,s);let l=r.x*Math.abs(Ei.x)+r.y*Math.abs(Ei.y)+r.z*Math.abs(Ei.z),c=e.dot(Ei),o=t.dot(Ei),h=i.dot(Ei);if(Math.max(-Math.max(c,o,h),Math.min(c,o,h))>l)return!1}return!0}var cp=new rn,zr=new D,Yo=new D,Jt=class{constructor(e=new D,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):cp.setFromPoints(e).getCenter(i);let r=0;for(let s=0,a=e.length;s<a;s++)r=Math.max(r,i.distanceToSquared(e[s]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;zr.subVectors(e,this.center);let t=zr.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),r=.5*(i-this.radius);this.center.addScaledVector(zr,r/i),this.radius+=r}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Yo.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(zr.copy(e.center).add(Yo)),this.expandByPoint(zr.copy(e.center).sub(Yo))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Bn=new D,Zo=new D,ks=new D,ri=new D,Jo=new D,zs=new D,Ko=new D,hi=class{constructor(e=new D,t=new D(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Bn)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Bn.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Bn.copy(this.origin).addScaledVector(this.direction,t),Bn.distanceToSquared(e))}distanceSqToSegment(e,t,i,r){Zo.copy(e).add(t).multiplyScalar(.5),ks.copy(t).sub(e).normalize(),ri.copy(this.origin).sub(Zo);let s=.5*e.distanceTo(t),a=-this.direction.dot(ks),l=ri.dot(this.direction),c=-ri.dot(ks),o=ri.lengthSq(),h=Math.abs(1-a*a),d,u,p,f;if(h>0)if(d=a*c-l,u=a*l-c,f=s*h,d>=0)if(u>=-f)if(u<=f){let v=1/h;d*=v,u*=v,p=d*(d+a*u+2*l)+u*(a*d+u+2*c)+o}else u=s,d=Math.max(0,-(a*u+l)),p=-d*d+u*(u+2*c)+o;else u=-s,d=Math.max(0,-(a*u+l)),p=-d*d+u*(u+2*c)+o;else u<=-f?(d=Math.max(0,-(-a*s+l)),u=d>0?-s:Math.min(Math.max(-s,-c),s),p=-d*d+u*(u+2*c)+o):u<=f?(d=0,u=Math.min(Math.max(-s,-c),s),p=u*(u+2*c)+o):(d=Math.max(0,-(a*s+l)),u=d>0?s:Math.min(Math.max(-s,-c),s),p=-d*d+u*(u+2*c)+o);else u=a>0?-s:s,d=Math.max(0,-(a*u+l)),p=-d*d+u*(u+2*c)+o;return i&&i.copy(this.origin).addScaledVector(this.direction,d),r&&r.copy(Zo).addScaledVector(ks,u),p}intersectSphere(e,t){Bn.subVectors(e.center,this.origin);let i=Bn.dot(this.direction),r=Bn.dot(Bn)-i*i,s=e.radius*e.radius;if(r>s)return null;let a=Math.sqrt(s-r),l=i-a,c=i+a;return c<0?null:l<0?this.at(c,t):this.at(l,t)}intersectsSphere(e){return!(e.radius<0)&&this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0?!0:e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,r,s,a,l,c,o=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return o>=0?(i=(e.min.x-u.x)*o,r=(e.max.x-u.x)*o):(i=(e.max.x-u.x)*o,r=(e.min.x-u.x)*o),h>=0?(s=(e.min.y-u.y)*h,a=(e.max.y-u.y)*h):(s=(e.max.y-u.y)*h,a=(e.min.y-u.y)*h),i>a||s>r?null:((s>i||isNaN(i))&&(i=s),(a<r||isNaN(r))&&(r=a),d>=0?(l=(e.min.z-u.z)*d,c=(e.max.z-u.z)*d):(l=(e.max.z-u.z)*d,c=(e.min.z-u.z)*d),i>c||l>r?null:((l>i||i!=i)&&(i=l),(c<r||r!=r)&&(r=c),r<0?null:this.at(i>=0?i:r,t)))}intersectsBox(e){return this.intersectBox(e,Bn)!==null}intersectTriangle(e,t,i,r,s){Jo.subVectors(t,e),zs.subVectors(i,e),Ko.crossVectors(Jo,zs);let a,l=this.direction.dot(Ko);if(l>0){if(r)return null;a=1}else{if(!(l<0))return null;a=-1,l=-l}ri.subVectors(this.origin,e);let c=a*this.direction.dot(zs.crossVectors(ri,zs));if(c<0)return null;let o=a*this.direction.dot(Jo.cross(ri));if(o<0||c+o>l)return null;let h=-a*ri.dot(Ko);return h<0?null:this.at(h/l,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ne=class n{constructor(e,t,i,r,s,a,l,c,o,h,d,u,p,f,v,m){n.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,r,s,a,l,c,o,h,d,u,p,f,v,m)}set(e,t,i,r,s,a,l,c,o,h,d,u,p,f,v,m){let g=this.elements;return g[0]=e,g[4]=t,g[8]=i,g[12]=r,g[1]=s,g[5]=a,g[9]=l,g[13]=c,g[2]=o,g[6]=h,g[10]=d,g[14]=u,g[3]=p,g[7]=f,g[11]=v,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new n().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,i=e.elements,r=1/Qi.setFromMatrixColumn(e,0).length(),s=1/Qi.setFromMatrixColumn(e,1).length(),a=1/Qi.setFromMatrixColumn(e,2).length();return t[0]=i[0]*r,t[1]=i[1]*r,t[2]=i[2]*r,t[3]=0,t[4]=i[4]*s,t[5]=i[5]*s,t[6]=i[6]*s,t[7]=0,t[8]=i[8]*a,t[9]=i[9]*a,t[10]=i[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,r=e.y,s=e.z,a=Math.cos(i),l=Math.sin(i),c=Math.cos(r),o=Math.sin(r),h=Math.cos(s),d=Math.sin(s);if(e.order==="XYZ"){let u=a*h,p=a*d,f=l*h,v=l*d;t[0]=c*h,t[4]=-c*d,t[8]=o,t[1]=p+f*o,t[5]=u-v*o,t[9]=-l*c,t[2]=v-u*o,t[6]=f+p*o,t[10]=a*c}else if(e.order==="YXZ"){let u=c*h,p=c*d,f=o*h,v=o*d;t[0]=u+v*l,t[4]=f*l-p,t[8]=a*o,t[1]=a*d,t[5]=a*h,t[9]=-l,t[2]=p*l-f,t[6]=v+u*l,t[10]=a*c}else if(e.order==="ZXY"){let u=c*h,p=c*d,f=o*h,v=o*d;t[0]=u-v*l,t[4]=-a*d,t[8]=f+p*l,t[1]=p+f*l,t[5]=a*h,t[9]=v-u*l,t[2]=-a*o,t[6]=l,t[10]=a*c}else if(e.order==="ZYX"){let u=a*h,p=a*d,f=l*h,v=l*d;t[0]=c*h,t[4]=f*o-p,t[8]=u*o+v,t[1]=c*d,t[5]=v*o+u,t[9]=p*o-f,t[2]=-o,t[6]=l*c,t[10]=a*c}else if(e.order==="YZX"){let u=a*c,p=a*o,f=l*c,v=l*o;t[0]=c*h,t[4]=v-u*d,t[8]=f*d+p,t[1]=d,t[5]=a*h,t[9]=-l*h,t[2]=-o*h,t[6]=p*d+f,t[10]=u-v*d}else if(e.order==="XZY"){let u=a*c,p=a*o,f=l*c,v=l*o;t[0]=c*h,t[4]=-d,t[8]=o*h,t[1]=u*d+v,t[5]=a*h,t[9]=p*d-f,t[2]=f*d-p,t[6]=l*h,t[10]=v*d+u}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(hp,e,up)}lookAt(e,t,i){let r=this.elements;return Xt.subVectors(e,t),Xt.lengthSq()===0&&(Xt.z=1),Xt.normalize(),si.crossVectors(i,Xt),si.lengthSq()===0&&(Math.abs(i.z)===1?Xt.x+=1e-4:Xt.z+=1e-4,Xt.normalize(),si.crossVectors(i,Xt)),si.normalize(),Gs.crossVectors(Xt,si),r[0]=si.x,r[4]=Gs.x,r[8]=Xt.x,r[1]=si.y,r[5]=Gs.y,r[9]=Xt.y,r[2]=si.z,r[6]=Gs.z,r[10]=Xt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,r=t.elements,s=this.elements,a=i[0],l=i[4],c=i[8],o=i[12],h=i[1],d=i[5],u=i[9],p=i[13],f=i[2],v=i[6],m=i[10],g=i[14],x=i[3],y=i[7],M=i[11],A=i[15],S=r[0],R=r[4],L=r[8],I=r[12],H=r[1],J=r[5],G=r[9],te=r[13],O=r[2],U=r[6],B=r[10],Y=r[14],K=r[3],ne=r[7],oe=r[11],ce=r[15];return s[0]=a*S+l*H+c*O+o*K,s[4]=a*R+l*J+c*U+o*ne,s[8]=a*L+l*G+c*B+o*oe,s[12]=a*I+l*te+c*Y+o*ce,s[1]=h*S+d*H+u*O+p*K,s[5]=h*R+d*J+u*U+p*ne,s[9]=h*L+d*G+u*B+p*oe,s[13]=h*I+d*te+u*Y+p*ce,s[2]=f*S+v*H+m*O+g*K,s[6]=f*R+v*J+m*U+g*ne,s[10]=f*L+v*G+m*B+g*oe,s[14]=f*I+v*te+m*Y+g*ce,s[3]=x*S+y*H+M*O+A*K,s[7]=x*R+y*J+M*U+A*ne,s[11]=x*L+y*G+M*B+A*oe,s[15]=x*I+y*te+M*Y+A*ce,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],r=e[8],s=e[12],a=e[1],l=e[5],c=e[9],o=e[13],h=e[2],d=e[6],u=e[10],p=e[14];return e[3]*(+s*c*d-r*o*d-s*l*u+i*o*u+r*l*p-i*c*p)+e[7]*(+t*c*p-t*o*u+s*a*u-r*a*p+r*o*h-s*c*h)+e[11]*(+t*o*d-t*l*p-s*a*d+i*a*p+s*l*h-i*o*h)+e[15]*(-r*l*h-t*c*d+t*l*u+r*a*d-i*a*u+i*c*h)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],r=e[2],s=e[3],a=e[4],l=e[5],c=e[6],o=e[7],h=e[8],d=e[9],u=e[10],p=e[11],f=e[12],v=e[13],m=e[14],g=e[15],x=d*m*o-v*u*o+v*c*p-l*m*p-d*c*g+l*u*g,y=f*u*o-h*m*o-f*c*p+a*m*p+h*c*g-a*u*g,M=h*v*o-f*d*o+f*l*p-a*v*p-h*l*g+a*d*g,A=f*d*c-h*v*c-f*l*u+a*v*u+h*l*m-a*d*m,S=t*x+i*y+r*M+s*A;if(S===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let R=1/S;return e[0]=x*R,e[1]=(v*u*s-d*m*s-v*r*p+i*m*p+d*r*g-i*u*g)*R,e[2]=(l*m*s-v*c*s+v*r*o-i*m*o-l*r*g+i*c*g)*R,e[3]=(d*c*s-l*u*s-d*r*o+i*u*o+l*r*p-i*c*p)*R,e[4]=y*R,e[5]=(h*m*s-f*u*s+f*r*p-t*m*p-h*r*g+t*u*g)*R,e[6]=(f*c*s-a*m*s-f*r*o+t*m*o+a*r*g-t*c*g)*R,e[7]=(a*u*s-h*c*s+h*r*o-t*u*o-a*r*p+t*c*p)*R,e[8]=M*R,e[9]=(f*d*s-h*v*s-f*i*p+t*v*p+h*i*g-t*d*g)*R,e[10]=(a*v*s-f*l*s+f*i*o-t*v*o-a*i*g+t*l*g)*R,e[11]=(h*l*s-a*d*s-h*i*o+t*d*o+a*i*p-t*l*p)*R,e[12]=A*R,e[13]=(h*v*r-f*d*r+f*i*u-t*v*u-h*i*m+t*d*m)*R,e[14]=(f*l*r-a*v*r-f*i*c+t*v*c+a*i*m-t*l*m)*R,e[15]=(a*d*r-h*l*r+h*i*c-t*d*c-a*i*u+t*l*u)*R,this}scale(e){let t=this.elements,i=e.x,r=e.y,s=e.z;return t[0]*=i,t[4]*=r,t[8]*=s,t[1]*=i,t[5]*=r,t[9]*=s,t[2]*=i,t[6]*=r,t[10]*=s,t[3]*=i,t[7]*=r,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,r))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),r=Math.sin(t),s=1-i,a=e.x,l=e.y,c=e.z,o=s*a,h=s*l;return this.set(o*a+i,o*l-r*c,o*c+r*l,0,o*l+r*c,h*l+i,h*c-r*a,0,o*c-r*l,h*c+r*a,s*c*c+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,r,s,a){return this.set(1,i,s,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,i){let r=this.elements,s=t._x,a=t._y,l=t._z,c=t._w,o=s+s,h=a+a,d=l+l,u=s*o,p=s*h,f=s*d,v=a*h,m=a*d,g=l*d,x=c*o,y=c*h,M=c*d,A=i.x,S=i.y,R=i.z;return r[0]=(1-(v+g))*A,r[1]=(p+M)*A,r[2]=(f-y)*A,r[3]=0,r[4]=(p-M)*S,r[5]=(1-(u+g))*S,r[6]=(m+x)*S,r[7]=0,r[8]=(f+y)*R,r[9]=(m-x)*R,r[10]=(1-(u+v))*R,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,i){let r=this.elements,s=Qi.set(r[0],r[1],r[2]).length(),a=Qi.set(r[4],r[5],r[6]).length(),l=Qi.set(r[8],r[9],r[10]).length();this.determinant()<0&&(s=-s),e.x=r[12],e.y=r[13],e.z=r[14],dn.copy(this);let c=1/s,o=1/a,h=1/l;return dn.elements[0]*=c,dn.elements[1]*=c,dn.elements[2]*=c,dn.elements[4]*=o,dn.elements[5]*=o,dn.elements[6]*=o,dn.elements[8]*=h,dn.elements[9]*=h,dn.elements[10]*=h,t.setFromRotationMatrix(dn),i.x=s,i.y=a,i.z=l,this}makePerspective(e,t,i,r,s,a,l=2e3,c=!1){let o=this.elements,h=2*s/(t-e),d=2*s/(i-r),u=(t+e)/(t-e),p=(i+r)/(i-r),f,v;if(c)f=s/(a-s),v=a*s/(a-s);else if(l===Wn)f=-(a+s)/(a-s),v=-2*a*s/(a-s);else{if(l!==Zr)throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+l);f=-a/(a-s),v=-a*s/(a-s)}return o[0]=h,o[4]=0,o[8]=u,o[12]=0,o[1]=0,o[5]=d,o[9]=p,o[13]=0,o[2]=0,o[6]=0,o[10]=f,o[14]=v,o[3]=0,o[7]=0,o[11]=-1,o[15]=0,this}makeOrthographic(e,t,i,r,s,a,l=2e3,c=!1){let o=this.elements,h=2/(t-e),d=2/(i-r),u=-(t+e)/(t-e),p=-(i+r)/(i-r),f,v;if(c)f=1/(a-s),v=a/(a-s);else if(l===Wn)f=-2/(a-s),v=-(a+s)/(a-s);else{if(l!==Zr)throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+l);f=-1/(a-s),v=-s/(a-s)}return o[0]=h,o[4]=0,o[8]=0,o[12]=u,o[1]=0,o[5]=d,o[9]=0,o[13]=p,o[2]=0,o[6]=0,o[10]=f,o[14]=v,o[3]=0,o[7]=0,o[11]=0,o[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let r=0;r<16;r++)if(t[r]!==i[r])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}},Qi=new D,dn=new Ne,hp=new D(0,0,0),up=new D(1,1,1),si=new D,Gs=new D,Xt=new D,ch=new Ne,hh=new Dt,Ut=class n{constructor(e=0,t=0,i=0,r=n.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=r}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,r=this._order){return this._x=e,this._y=t,this._z=i,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let r=e.elements,s=r[0],a=r[4],l=r[8],c=r[1],o=r[5],h=r[9],d=r[2],u=r[6],p=r[10];switch(t){case"XYZ":this._y=Math.asin(He(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,p),this._z=Math.atan2(-a,s)):(this._x=Math.atan2(u,o),this._z=0);break;case"YXZ":this._x=Math.asin(-He(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(l,p),this._z=Math.atan2(c,o)):(this._y=Math.atan2(-d,s),this._z=0);break;case"ZXY":this._x=Math.asin(He(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,p),this._z=Math.atan2(-a,o)):(this._y=0,this._z=Math.atan2(c,s));break;case"ZYX":this._y=Math.asin(-He(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,p),this._z=Math.atan2(c,s)):(this._x=0,this._z=Math.atan2(-a,o));break;case"YZX":this._z=Math.asin(He(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-h,o),this._y=Math.atan2(-d,s)):(this._x=0,this._y=Math.atan2(l,p));break;case"XZY":this._z=Math.asin(-He(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,o),this._y=Math.atan2(l,s)):(this._x=Math.atan2(-h,p),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return ch.makeRotationFromQuaternion(e),this.setFromRotationMatrix(ch,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return hh.setFromEuler(this),this.setFromQuaternion(hh,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Ut.DEFAULT_ORDER="XYZ";var hr=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},dp=0,uh=new D,er=new Dt,kn=new Ne,Vs=new D,Gr=new D,pp=new D,fp=new Dt,dh=new D(1,0,0),ph=new D(0,1,0),fh=new D(0,0,1),mh={type:"added"},mp={type:"removed"},tr={type:"childadded",child:null},$o={type:"childremoved",child:null},St=class n extends jn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:dp++}),this.uuid=wr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let e=new D,t=new Ut,i=new Dt,r=new D(1,1,1);t._onChange(function(){i.setFromEuler(t,!1)}),i._onChange(function(){t.setFromQuaternion(i,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:r},modelViewMatrix:{value:new Ne},normalMatrix:{value:new Oe}}),this.matrix=new Ne,this.matrixWorld=new Ne,this.matrixAutoUpdate=n.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new hr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return er.setFromAxisAngle(e,t),this.quaternion.multiply(er),this}rotateOnWorldAxis(e,t){return er.setFromAxisAngle(e,t),this.quaternion.premultiply(er),this}rotateX(e){return this.rotateOnAxis(dh,e)}rotateY(e){return this.rotateOnAxis(ph,e)}rotateZ(e){return this.rotateOnAxis(fh,e)}translateOnAxis(e,t){return uh.copy(e).applyQuaternion(this.quaternion),this.position.add(uh.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(dh,e)}translateY(e){return this.translateOnAxis(ph,e)}translateZ(e){return this.translateOnAxis(fh,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(kn.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Vs.copy(e):Vs.set(e,t,i);let r=this.parent;this.updateWorldMatrix(!0,!1),Gr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?kn.lookAt(Gr,Vs,this.up):kn.lookAt(Vs,Gr,this.up),this.quaternion.setFromRotationMatrix(kn),r&&(kn.extractRotation(r.matrixWorld),er.setFromRotationMatrix(kn),this.quaternion.premultiply(er.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(mh),tr.child=e,this.dispatchEvent(tr),tr.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(mp),$o.child=e,this.dispatchEvent($o),$o.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),kn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),kn.multiply(e.parent.matrixWorld)),e.applyMatrix4(kn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(mh),tr.child=e,this.dispatchEvent(tr),tr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,r=this.children.length;i<r;i++){let s=this.children[i].getObjectByProperty(e,t);if(s!==void 0)return s}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let r=this.children;for(let s=0,a=r.length;s<a;s++)r[s].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Gr,e,pp),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Gr,fp,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let i=0,r=t.length;i<r;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,r=t.length;i<r;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,r=t.length;i<r;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let r=this.children;for(let s=0,a=r.length;s<a;s++)r[s].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let r={};function s(l,c){return l[c.uuid]===void 0&&(l[c.uuid]=c.toJSON(e)),c.uuid}if(r.uuid=this.uuid,r.type=this.type,this.name!==""&&(r.name=this.name),this.castShadow===!0&&(r.castShadow=!0),this.receiveShadow===!0&&(r.receiveShadow=!0),this.visible===!1&&(r.visible=!1),this.frustumCulled===!1&&(r.frustumCulled=!1),this.renderOrder!==0&&(r.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(r.matrixAutoUpdate=!1),this.isInstancedMesh&&(r.type="InstancedMesh",r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type="BatchedMesh",r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(l=>({...l,boundingBox:l.boundingBox?l.boundingBox.toJSON():void 0,boundingSphere:l.boundingSphere?l.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(l=>({...l})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON())),this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=s(e.geometries,this.geometry);let l=this.geometry.parameters;if(l!==void 0&&l.shapes!==void 0){let c=l.shapes;if(Array.isArray(c))for(let o=0,h=c.length;o<h;o++){let d=c[o];s(e.shapes,d)}else s(e.shapes,c)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let l=[];for(let c=0,o=this.material.length;c<o;c++)l.push(s(e.materials,this.material[c]));r.material=l}else r.material=s(e.materials,this.material);if(this.children.length>0){r.children=[];for(let l=0;l<this.children.length;l++)r.children.push(this.children[l].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let l=0;l<this.animations.length;l++){let c=this.animations[l];r.animations.push(s(e.animations,c))}}if(t){let l=a(e.geometries),c=a(e.materials),o=a(e.textures),h=a(e.images),d=a(e.shapes),u=a(e.skeletons),p=a(e.animations),f=a(e.nodes);l.length>0&&(i.geometries=l),c.length>0&&(i.materials=c),o.length>0&&(i.textures=o),h.length>0&&(i.images=h),d.length>0&&(i.shapes=d),u.length>0&&(i.skeletons=u),p.length>0&&(i.animations=p),f.length>0&&(i.nodes=f)}return i.object=r,i;function a(l){let c=[];for(let o in l){let h=l[o];delete h.metadata,c.push(h)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let r=e.children[i];this.add(r.clone())}return this}};St.DEFAULT_UP=new D(0,1,0),St.DEFAULT_MATRIX_AUTO_UPDATE=!0,St.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var pn=new D,zn=new D,Qo=new D,Gn=new D,nr=new D,ir=new D,gh=new D,el=new D,tl=new D,nl=new D,il=new Ke,rl=new Ke,sl=new Ke,Vn=class n{constructor(e=new D,t=new D,i=new D){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,r){r.subVectors(i,t),pn.subVectors(e,t),r.cross(pn);let s=r.lengthSq();return s>0?r.multiplyScalar(1/Math.sqrt(s)):r.set(0,0,0)}static getBarycoord(e,t,i,r,s){pn.subVectors(r,t),zn.subVectors(i,t),Qo.subVectors(e,t);let a=pn.dot(pn),l=pn.dot(zn),c=pn.dot(Qo),o=zn.dot(zn),h=zn.dot(Qo),d=a*o-l*l;if(d===0)return s.set(0,0,0),null;let u=1/d,p=(o*c-l*h)*u,f=(a*h-l*c)*u;return s.set(1-p-f,f,p)}static containsPoint(e,t,i,r){return this.getBarycoord(e,t,i,r,Gn)!==null&&Gn.x>=0&&Gn.y>=0&&Gn.x+Gn.y<=1}static getInterpolation(e,t,i,r,s,a,l,c){return this.getBarycoord(e,t,i,r,Gn)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(s,Gn.x),c.addScaledVector(a,Gn.y),c.addScaledVector(l,Gn.z),c)}static getInterpolatedAttribute(e,t,i,r,s,a){return il.setScalar(0),rl.setScalar(0),sl.setScalar(0),il.fromBufferAttribute(e,t),rl.fromBufferAttribute(e,i),sl.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(il,s.x),a.addScaledVector(rl,s.y),a.addScaledVector(sl,s.z),a}static isFrontFacing(e,t,i,r){return pn.subVectors(i,t),zn.subVectors(e,t),pn.cross(zn).dot(r)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,r){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,i,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return pn.subVectors(this.c,this.b),zn.subVectors(this.a,this.b),.5*pn.cross(zn).length()}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return n.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return n.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,r,s){return n.getInterpolation(e,this.a,this.b,this.c,t,i,r,s)}containsPoint(e){return n.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return n.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,r=this.b,s=this.c,a,l;nr.subVectors(r,i),ir.subVectors(s,i),el.subVectors(e,i);let c=nr.dot(el),o=ir.dot(el);if(c<=0&&o<=0)return t.copy(i);tl.subVectors(e,r);let h=nr.dot(tl),d=ir.dot(tl);if(h>=0&&d<=h)return t.copy(r);let u=c*d-h*o;if(u<=0&&c>=0&&h<=0)return a=c/(c-h),t.copy(i).addScaledVector(nr,a);nl.subVectors(e,s);let p=nr.dot(nl),f=ir.dot(nl);if(f>=0&&p<=f)return t.copy(s);let v=p*o-c*f;if(v<=0&&o>=0&&f<=0)return l=o/(o-f),t.copy(i).addScaledVector(ir,l);let m=h*f-p*d;if(m<=0&&d-h>=0&&p-f>=0)return gh.subVectors(s,r),l=(d-h)/(d-h+(p-f)),t.copy(r).addScaledVector(gh,l);let g=1/(m+v+u);return a=v*g,l=u*g,t.copy(i).addScaledVector(nr,a).addScaledVector(ir,l)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Pu={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},ai={h:0,s:0,l:0},Hs={h:0,s:0,l:0};function al(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+6*(e-n)*t:t<.5?e:t<2/3?n+6*(e-n)*(2/3-t):n}var Ce=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let r=e;r&&r.isColor?this.copy(r):typeof r=="number"?this.setHex(r):typeof r=="string"&&this.setStyle(r)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=et){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(255&e)/255,Ze.colorSpaceToWorking(this,t),this}setRGB(e,t,i,r=Ze.workingColorSpace){return this.r=e,this.g=t,this.b=i,Ze.colorSpaceToWorking(this,r),this}setHSL(e,t,i,r=Ze.workingColorSpace){if(e=sp(e,1),t=He(t,0,1),i=He(i,0,1),t===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+t):i+t-i*t,a=2*i-s;this.r=al(a,s,e+1/3),this.g=al(a,s,e),this.b=al(a,s,e-1/3)}return Ze.colorSpaceToWorking(this,r),this}setStyle(e,t=et){function i(s){s!==void 0&&parseFloat(s)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,a=r[1],l=r[2];switch(a){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return i(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=r[1],a=s.length;if(a===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(s,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=et){let i=Pu[e.toLowerCase()];return i!==void 0?this.setHex(i,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Hn(e.r),this.g=Hn(e.g),this.b=Hn(e.b),this}copyLinearToSRGB(e){return this.r=ar(e.r),this.g=ar(e.g),this.b=ar(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=et){return Ze.workingToColorSpace(Lt.copy(this),e),65536*Math.round(He(255*Lt.r,0,255))+256*Math.round(He(255*Lt.g,0,255))+Math.round(He(255*Lt.b,0,255))}getHexString(e=et){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Ze.workingColorSpace){Ze.workingToColorSpace(Lt.copy(this),t);let i=Lt.r,r=Lt.g,s=Lt.b,a=Math.max(i,r,s),l=Math.min(i,r,s),c,o,h=(l+a)/2;if(l===a)c=0,o=0;else{let d=a-l;switch(o=h<=.5?d/(a+l):d/(2-a-l),a){case i:c=(r-s)/d+(r<s?6:0);break;case r:c=(s-i)/d+2;break;case s:c=(i-r)/d+4}c/=6}return e.h=c,e.s=o,e.l=h,e}getRGB(e,t=Ze.workingColorSpace){return Ze.workingToColorSpace(Lt.copy(this),t),e.r=Lt.r,e.g=Lt.g,e.b=Lt.b,e}getStyle(e=et){Ze.workingToColorSpace(Lt.copy(this),e);let t=Lt.r,i=Lt.g,r=Lt.b;return e!==et?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${r.toFixed(3)})`:`rgb(${Math.round(255*t)},${Math.round(255*i)},${Math.round(255*r)})`}offsetHSL(e,t,i){return this.getHSL(ai),this.setHSL(ai.h+e,ai.s+t,ai.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(ai),e.getHSL(Hs);let i=Vo(ai.h,Hs.h,t),r=Vo(ai.s,Hs.s,t),s=Vo(ai.l,Hs.l,t);return this.setHSL(i,r,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,r=this.b,s=e.elements;return this.r=s[0]*t+s[3]*i+s[6]*r,this.g=s[1]*t+s[4]*i+s[7]*r,this.b=s[2]*t+s[5]*i+s[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Lt=new Ce;Ce.NAMES=Pu;var gp=0,wn=class extends jn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:gp++}),this.uuid=wr(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ce(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ri,this.stencilZFail=Ri,this.stencilZPass=Ri,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r!==void 0?r&&r.isColor?r.set(i):r&&r.isVector3&&i&&i.isVector3?r.copy(i):this[t]=i:console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`)}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};function r(s){let a=[];for(let l in s){let c=s[l];delete c.metadata,a.push(c)}return a}if(i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==1&&(i.blending=this.blending),this.side!==0&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==204&&(i.blendSrc=this.blendSrc),this.blendDst!==205&&(i.blendDst=this.blendDst),this.blendEquation!==100&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==3&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==519&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Ri&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Ri&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Ri&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData),t){let s=r(e.textures),a=r(e.images);s.length>0&&(i.textures=s),a.length>0&&(i.images=a)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let r=t.length;i=new Array(r);for(let s=0;s!==r;++s)i[s]=t[s].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}},st=class extends wn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ce(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ut,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},t0=vp();function vp(){let n=new ArrayBuffer(4),e=new Float32Array(n),t=new Uint32Array(n),i=new Uint32Array(512),r=new Uint32Array(512);for(let c=0;c<256;++c){let o=c-127;o<-27?(i[c]=0,i[256|c]=32768,r[c]=24,r[256|c]=24):o<-14?(i[c]=1024>>-o-14,i[256|c]=1024>>-o-14|32768,r[c]=-o-1,r[256|c]=-o-1):o<=15?(i[c]=o+15<<10,i[256|c]=o+15<<10|32768,r[c]=13,r[256|c]=13):o<128?(i[c]=31744,i[256|c]=64512,r[c]=24,r[256|c]=24):(i[c]=31744,i[256|c]=64512,r[c]=13,r[256|c]=13)}let s=new Uint32Array(2048),a=new Uint32Array(64),l=new Uint32Array(64);for(let c=1;c<1024;++c){let o=c<<13,h=0;for(;!(8388608&o);)o<<=1,h-=8388608;o&=-8388609,h+=947912704,s[c]=o|h}for(let c=1024;c<2048;++c)s[c]=939524096+(c-1024<<13);for(let c=1;c<31;++c)a[c]=c<<23;a[31]=1199570944,a[32]=2147483648;for(let c=33;c<63;++c)a[c]=2147483648+(c-32<<23);a[63]=3347054592;for(let c=1;c<64;++c)c!==32&&(l[c]=1024);return{floatView:e,uint32View:t,baseTable:i,shiftTable:r,mantissaTable:s,exponentTable:a,offsetTable:l}}var ft=new D,Ws=new ue,xp=0,Ct=class{constructor(e,t,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:xp++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=yl,this.updateRanges=[],this.gpuType=Rn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let r=0,s=this.itemSize;r<s;r++)this.array[e+r]=t.array[i+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Ws.fromBufferAttribute(this,t),Ws.applyMatrix3(e),this.setXY(t,Ws.x,Ws.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix3(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix4(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyNormalMatrix(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.transformDirection(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=Br(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=Ht(i,this.array)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=Br(t,this.array)),t}setX(e,t){return this.normalized&&(t=Ht(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=Br(t,this.array)),t}setY(e,t){return this.normalized&&(t=Ht(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=Br(t,this.array)),t}setZ(e,t){return this.normalized&&(t=Ht(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=Br(t,this.array)),t}setW(e,t){return this.normalized&&(t=Ht(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=Ht(t,this.array),i=Ht(i,this.array)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,r){return e*=this.itemSize,this.normalized&&(t=Ht(t,this.array),i=Ht(i,this.array),r=Ht(r,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=r,this}setXYZW(e,t,i,r,s){return e*=this.itemSize,this.normalized&&(t=Ht(t,this.array),i=Ht(i,this.array),r=Ht(r,this.array),s=Ht(s,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=r,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==yl&&(e.usage=this.usage),e}};var $r=class extends Ct{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var Qr=class extends Ct{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var Te=class extends Ct{constructor(e,t,i){super(new Float32Array(e),t,i)}},_p=0,nn=new Ne,ol=new St,rr=new D,qt=new rn,Vr=new rn,bt=new D,Ye=class n extends jn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:_p++}),this.uuid=wr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(vc(e)?Qr:$r)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new Oe().getNormalMatrix(e);i.applyNormalMatrix(s),i.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return nn.makeRotationFromQuaternion(e),this.applyMatrix4(nn),this}rotateX(e){return nn.makeRotationX(e),this.applyMatrix4(nn),this}rotateY(e){return nn.makeRotationY(e),this.applyMatrix4(nn),this}rotateZ(e){return nn.makeRotationZ(e),this.applyMatrix4(nn),this}translate(e,t,i){return nn.makeTranslation(e,t,i),this.applyMatrix4(nn),this}scale(e,t,i){return nn.makeScale(e,t,i),this.applyMatrix4(nn),this}lookAt(e){return ol.lookAt(e),ol.updateMatrix(),this.applyMatrix4(ol.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(rr).negate(),this.translate(rr.x,rr.y,rr.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let r=0,s=e.length;r<s;r++){let a=e[r];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Te(i,3))}else{let i=Math.min(e.length,t.count);for(let r=0;r<i;r++){let s=e[r];t.setXYZ(r,s.x,s.y,s.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new rn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),void this.boundingBox.set(new D(-1/0,-1/0,-1/0),new D(1/0,1/0,1/0));if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,r=t.length;i<r;i++){let s=t[i];qt.setFromBufferAttribute(s),this.morphTargetsRelative?(bt.addVectors(this.boundingBox.min,qt.min),this.boundingBox.expandByPoint(bt),bt.addVectors(this.boundingBox.max,qt.max),this.boundingBox.expandByPoint(bt)):(this.boundingBox.expandByPoint(qt.min),this.boundingBox.expandByPoint(qt.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Jt);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),void this.boundingSphere.set(new D,1/0);if(e){let i=this.boundingSphere.center;if(qt.setFromBufferAttribute(e),t)for(let s=0,a=t.length;s<a;s++){let l=t[s];Vr.setFromBufferAttribute(l),this.morphTargetsRelative?(bt.addVectors(qt.min,Vr.min),qt.expandByPoint(bt),bt.addVectors(qt.max,Vr.max),qt.expandByPoint(bt)):(qt.expandByPoint(Vr.min),qt.expandByPoint(Vr.max))}qt.getCenter(i);let r=0;for(let s=0,a=e.count;s<a;s++)bt.fromBufferAttribute(e,s),r=Math.max(r,i.distanceToSquared(bt));if(t)for(let s=0,a=t.length;s<a;s++){let l=t[s],c=this.morphTargetsRelative;for(let o=0,h=l.count;o<h;o++)bt.fromBufferAttribute(l,o),c&&(rr.fromBufferAttribute(e,o),bt.add(rr)),r=Math.max(r,i.distanceToSquared(bt))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0)return void console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");let i=t.position,r=t.normal,s=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Ct(new Float32Array(4*i.count),4));let a=this.getAttribute("tangent"),l=[],c=[];for(let L=0;L<i.count;L++)l[L]=new D,c[L]=new D;let o=new D,h=new D,d=new D,u=new ue,p=new ue,f=new ue,v=new D,m=new D;function g(L,I,H){o.fromBufferAttribute(i,L),h.fromBufferAttribute(i,I),d.fromBufferAttribute(i,H),u.fromBufferAttribute(s,L),p.fromBufferAttribute(s,I),f.fromBufferAttribute(s,H),h.sub(o),d.sub(o),p.sub(u),f.sub(u);let J=1/(p.x*f.y-f.x*p.y);isFinite(J)&&(v.copy(h).multiplyScalar(f.y).addScaledVector(d,-p.y).multiplyScalar(J),m.copy(d).multiplyScalar(p.x).addScaledVector(h,-f.x).multiplyScalar(J),l[L].add(v),l[I].add(v),l[H].add(v),c[L].add(m),c[I].add(m),c[H].add(m))}let x=this.groups;x.length===0&&(x=[{start:0,count:e.count}]);for(let L=0,I=x.length;L<I;++L){let H=x[L],J=H.start;for(let G=J,te=J+H.count;G<te;G+=3)g(e.getX(G+0),e.getX(G+1),e.getX(G+2))}let y=new D,M=new D,A=new D,S=new D;function R(L){A.fromBufferAttribute(r,L),S.copy(A);let I=l[L];y.copy(I),y.sub(A.multiplyScalar(A.dot(I))).normalize(),M.crossVectors(S,I);let H=M.dot(c[L])<0?-1:1;a.setXYZW(L,y.x,y.y,y.z,H)}for(let L=0,I=x.length;L<I;++L){let H=x[L],J=H.start;for(let G=J,te=J+H.count;G<te;G+=3)R(e.getX(G+0)),R(e.getX(G+1)),R(e.getX(G+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new Ct(new Float32Array(3*t.count),3),this.setAttribute("normal",i);else for(let u=0,p=i.count;u<p;u++)i.setXYZ(u,0,0,0);let r=new D,s=new D,a=new D,l=new D,c=new D,o=new D,h=new D,d=new D;if(e)for(let u=0,p=e.count;u<p;u+=3){let f=e.getX(u+0),v=e.getX(u+1),m=e.getX(u+2);r.fromBufferAttribute(t,f),s.fromBufferAttribute(t,v),a.fromBufferAttribute(t,m),h.subVectors(a,s),d.subVectors(r,s),h.cross(d),l.fromBufferAttribute(i,f),c.fromBufferAttribute(i,v),o.fromBufferAttribute(i,m),l.add(h),c.add(h),o.add(h),i.setXYZ(f,l.x,l.y,l.z),i.setXYZ(v,c.x,c.y,c.z),i.setXYZ(m,o.x,o.y,o.z)}else for(let u=0,p=t.count;u<p;u+=3)r.fromBufferAttribute(t,u+0),s.fromBufferAttribute(t,u+1),a.fromBufferAttribute(t,u+2),h.subVectors(a,s),d.subVectors(r,s),h.cross(d),i.setXYZ(u+0,h.x,h.y,h.z),i.setXYZ(u+1,h.x,h.y,h.z),i.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)bt.fromBufferAttribute(e,t),bt.normalize(),e.setXYZ(t,bt.x,bt.y,bt.z)}toNonIndexed(){function e(l,c){let o=l.array,h=l.itemSize,d=l.normalized,u=new o.constructor(c.length*h),p=0,f=0;for(let v=0,m=c.length;v<m;v++){p=l.isInterleavedBufferAttribute?c[v]*l.data.stride+l.offset:c[v]*h;for(let g=0;g<h;g++)u[f++]=o[p++]}return new Ct(u,h,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new n,i=this.index.array,r=this.attributes;for(let l in r){let c=e(r[l],i);t.setAttribute(l,c)}let s=this.morphAttributes;for(let l in s){let c=[],o=s[l];for(let h=0,d=o.length;h<d;h++){let u=e(o[h],i);c.push(u)}t.morphAttributes[l]=c}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let l=0,c=a.length;l<c;l++){let o=a[l];t.addGroup(o.start,o.count,o.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let c=this.parameters;for(let o in c)c[o]!==void 0&&(e[o]=c[o]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let c in i){let o=i[c];e.data.attributes[c]=o.toJSON(e.data)}let r={},s=!1;for(let c in this.morphAttributes){let o=this.morphAttributes[c],h=[];for(let d=0,u=o.length;d<u;d++){let p=o[d];h.push(p.toJSON(e.data))}h.length>0&&(r[c]=h,s=!0)}s&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let l=this.boundingSphere;return l!==null&&(e.data.boundingSphere=l.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let r=e.attributes;for(let o in r){let h=r[o];this.setAttribute(o,h.clone(t))}let s=e.morphAttributes;for(let o in s){let h=[],d=s[o];for(let u=0,p=d.length;u<p;u++)h.push(d[u].clone(t));this.morphAttributes[o]=h}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let o=0,h=a.length;o<h;o++){let d=a[o];this.addGroup(d.start,d.count,d.materialIndex)}let l=e.boundingBox;l!==null&&(this.boundingBox=l.clone());let c=e.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},vh=new Ne,Ai=new hi,js=new Jt,xh=new D,Xs=new D,qs=new D,Ys=new D,ll=new D,Zs=new D,_h=new D,Js=new D,Je=class extends St{constructor(e=new Ye,t=new st){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let i=e[t[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=i.length;r<s;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){let i=this.geometry,r=i.attributes.position,s=i.morphAttributes.position,a=i.morphTargetsRelative;t.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(s&&l){Zs.set(0,0,0);for(let c=0,o=s.length;c<o;c++){let h=l[c],d=s[c];h!==0&&(ll.fromBufferAttribute(d,e),a?Zs.addScaledVector(ll,h):Zs.addScaledVector(ll.sub(t),h))}t.add(Zs)}return t}raycast(e,t){let i=this.geometry,r=this.material,s=this.matrixWorld;if(r!==void 0){if(i.boundingSphere===null&&i.computeBoundingSphere(),js.copy(i.boundingSphere),js.applyMatrix4(s),Ai.copy(e.ray).recast(e.near),js.containsPoint(Ai.origin)===!1&&(Ai.intersectSphere(js,xh)===null||Ai.origin.distanceToSquared(xh)>(e.far-e.near)**2))return;vh.copy(s).invert(),Ai.copy(e.ray).applyMatrix4(vh),i.boundingBox!==null&&Ai.intersectsBox(i.boundingBox)===!1||this._computeIntersections(e,t,Ai)}}_computeIntersections(e,t,i){let r,s=this.geometry,a=this.material,l=s.index,c=s.attributes.position,o=s.attributes.uv,h=s.attributes.uv1,d=s.attributes.normal,u=s.groups,p=s.drawRange;if(l!==null)if(Array.isArray(a))for(let f=0,v=u.length;f<v;f++){let m=u[f],g=a[m.materialIndex];for(let x=Math.max(m.start,p.start),y=Math.min(l.count,Math.min(m.start+m.count,p.start+p.count));x<y;x+=3)r=Ks(this,g,e,i,o,h,d,l.getX(x),l.getX(x+1),l.getX(x+2)),r&&(r.faceIndex=Math.floor(x/3),r.face.materialIndex=m.materialIndex,t.push(r))}else for(let f=Math.max(0,p.start),v=Math.min(l.count,p.start+p.count);f<v;f+=3)r=Ks(this,a,e,i,o,h,d,l.getX(f),l.getX(f+1),l.getX(f+2)),r&&(r.faceIndex=Math.floor(f/3),t.push(r));else if(c!==void 0)if(Array.isArray(a))for(let f=0,v=u.length;f<v;f++){let m=u[f],g=a[m.materialIndex];for(let x=Math.max(m.start,p.start),y=Math.min(c.count,Math.min(m.start+m.count,p.start+p.count));x<y;x+=3)r=Ks(this,g,e,i,o,h,d,x,x+1,x+2),r&&(r.faceIndex=Math.floor(x/3),r.face.materialIndex=m.materialIndex,t.push(r))}else for(let f=Math.max(0,p.start),v=Math.min(c.count,p.start+p.count);f<v;f+=3)r=Ks(this,a,e,i,o,h,d,f,f+1,f+2),r&&(r.faceIndex=Math.floor(f/3),t.push(r))}};function Ks(n,e,t,i,r,s,a,l,c,o){n.getVertexPosition(l,Xs),n.getVertexPosition(c,qs),n.getVertexPosition(o,Ys);let h=(function(d,u,p,f,v,m,g,x){let y;if(y=u.side===1?f.intersectTriangle(g,m,v,!0,x):f.intersectTriangle(v,m,g,u.side===0,x),y===null)return null;Js.copy(x),Js.applyMatrix4(d.matrixWorld);let M=p.ray.origin.distanceTo(Js);return M<p.near||M>p.far?null:{distance:M,point:Js.clone(),object:d}})(n,e,t,i,Xs,qs,Ys,_h);if(h){let d=new D;Vn.getBarycoord(_h,Xs,qs,Ys,d),r&&(h.uv=Vn.getInterpolatedAttribute(r,l,c,o,d,new ue)),s&&(h.uv1=Vn.getInterpolatedAttribute(s,l,c,o,d,new ue)),a&&(h.normal=Vn.getInterpolatedAttribute(a,l,c,o,d,new D),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let u={a:l,b:c,c:o,normal:new D,materialIndex:0};Vn.getNormal(Xs,qs,Ys,u.normal),h.face=u,h.barycoord=d}return h}var Xn=class n extends Ye{constructor(e=1,t=1,i=1,r=1,s=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:r,heightSegments:s,depthSegments:a};let l=this;r=Math.floor(r),s=Math.floor(s),a=Math.floor(a);let c=[],o=[],h=[],d=[],u=0,p=0;function f(v,m,g,x,y,M,A,S,R,L,I){let H=M/R,J=A/L,G=M/2,te=A/2,O=S/2,U=R+1,B=L+1,Y=0,K=0,ne=new D;for(let oe=0;oe<B;oe++){let ce=oe*J-te;for(let q=0;q<U;q++){let W=q*H-G;ne[v]=W*x,ne[m]=ce*y,ne[g]=O,o.push(ne.x,ne.y,ne.z),ne[v]=0,ne[m]=0,ne[g]=S>0?1:-1,h.push(ne.x,ne.y,ne.z),d.push(q/R),d.push(1-oe/L),Y+=1}}for(let oe=0;oe<L;oe++)for(let ce=0;ce<R;ce++){let q=u+ce+U*oe,W=u+ce+U*(oe+1),Z=u+(ce+1)+U*(oe+1),$=u+(ce+1)+U*oe;c.push(q,W,$),c.push(W,Z,$),K+=6}l.addGroup(p,K,I),p+=K,u+=Y}f("z","y","x",-1,-1,i,t,e,a,s,0),f("z","y","x",1,-1,i,t,-e,a,s,1),f("x","z","y",1,1,e,i,t,r,a,2),f("x","z","y",1,-1,e,i,-t,r,a,3),f("x","y","z",1,-1,e,t,i,r,s,4),f("x","y","z",-1,-1,e,t,-i,r,s,5),this.setIndex(c),this.setAttribute("position",new Te(o,3)),this.setAttribute("normal",new Te(h,3)),this.setAttribute("uv",new Te(d,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function Gi(n){let e={};for(let t in n){e[t]={};for(let i in n[t]){let r=n[t][i];r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)?r.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=r.clone():Array.isArray(r)?e[t][i]=r.slice():e[t][i]=r}}return e}function Ft(n){let e={};for(let t=0;t<n.length;t++){let i=Gi(n[t]);for(let r in i)e[r]=i[r]}return e}function xc(n){let e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Ze.workingColorSpace}var Iu={clone:Gi,merge:Ft},Tt=class extends wn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,this.fragmentShader=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Gi(e.uniforms),this.uniformsGroups=(function(t){let i=[];for(let r=0;r<t.length;r++)i.push(t[r].clone());return i})(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let r in this.uniforms){let s=this.uniforms[r].value;s&&s.isTexture?t.uniforms[r]={type:"t",value:s.toJSON(e).uuid}:s&&s.isColor?t.uniforms[r]={type:"c",value:s.getHex()}:s&&s.isVector2?t.uniforms[r]={type:"v2",value:s.toArray()}:s&&s.isVector3?t.uniforms[r]={type:"v3",value:s.toArray()}:s&&s.isVector4?t.uniforms[r]={type:"v4",value:s.toArray()}:s&&s.isMatrix3?t.uniforms[r]={type:"m3",value:s.toArray()}:s&&s.isMatrix4?t.uniforms[r]={type:"m4",value:s.toArray()}:t.uniforms[r]={value:s}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let r in this.extensions)this.extensions[r]===!0&&(i[r]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}},ur=class extends St{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ne,this.projectionMatrix=new Ne,this.projectionMatrixInverse=new Ne,this.coordinateSystem=Wn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},oi=new D,yh=new ue,Mh=new ue,At=class extends ur{constructor(e=50,t=1,i=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=2*pa*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(.5*ca*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return 2*pa*Math.atan(Math.tan(.5*ca*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){oi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(oi.x,oi.y).multiplyScalar(-e/oi.z),oi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(oi.x,oi.y).multiplyScalar(-e/oi.z)}getViewSize(e,t){return this.getViewBounds(e,yh,Mh),t.subVectors(Mh,yh)}setViewOffset(e,t,i,r,s,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=r,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(.5*ca*this.fov)/this.zoom,i=2*t,r=this.aspect*i,s=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let c=a.fullWidth,o=a.fullHeight;s+=a.offsetX*r/c,t-=a.offsetY*i/o,r*=a.width/c,i*=a.height/o}let l=this.filmOffset;l!==0&&(s+=e*l/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+r,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},sr=-90,va=class extends St{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new At(sr,1,e,t);r.layers=this.layers,this.add(r);let s=new At(sr,1,e,t);s.layers=this.layers,this.add(s);let a=new At(sr,1,e,t);a.layers=this.layers,this.add(a);let l=new At(sr,1,e,t);l.layers=this.layers,this.add(l);let c=new At(sr,1,e,t);c.layers=this.layers,this.add(c);let o=new At(sr,1,e,t);o.layers=this.layers,this.add(o)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,r,s,a,l,c]=t;for(let o of t)this.remove(o);if(e===Wn)i.up.set(0,1,0),i.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),l.up.set(0,1,0),l.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else{if(e!==Zr)throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);i.up.set(0,-1,0),i.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),l.up.set(0,-1,0),l.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1)}for(let o of t)this.add(o),o.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,a,l,c,o,h]=this.children,d=e.getRenderTarget(),u=e.getActiveCubeFace(),p=e.getActiveMipmapLevel(),f=e.xr.enabled;e.xr.enabled=!1;let v=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,r),e.render(t,s),e.setRenderTarget(i,1,r),e.render(t,a),e.setRenderTarget(i,2,r),e.render(t,l),e.setRenderTarget(i,3,r),e.render(t,c),e.setRenderTarget(i,4,r),e.render(t,o),i.texture.generateMipmaps=v,e.setRenderTarget(i,5,r),e.render(t,h),e.setRenderTarget(d,u,p),e.xr.enabled=f,i.texture.needsPMREMUpdate=!0}},es=class extends Wt{constructor(e=[],t=301,i,r,s,a,l,c,o,h){super(e,t,i,r,s,a,l,c,o,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},xa=class extends Tn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},r=[i,i,i,i,i,i];this.texture=new es(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new Xn(5,5,5),s=new Tt({name:"CubemapFromEquirect",uniforms:Gi(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:1,blending:0});s.uniforms.tEquirect.value=t;let a=new Je(r,s),l=t.minFilter;return t.minFilter===Bi&&(t.minFilter=Sn),new va(1,10,this).update(e,a),t.minFilter=l,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,i=!0,r=!0){let s=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,i,r);e.setRenderTarget(s)}},Yt=class extends St{constructor(){super(),this.isGroup=!0,this.type="Group"}},yp={type:"move"},dr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Yt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Yt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new D,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new D),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Yt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new D,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new D),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let r=null,s=null,a=null,l=this._targetRay,c=this._grip,o=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(o&&e.hand){a=!0;for(let v of e.hand.values()){let m=t.getJointPose(v,i),g=this._getHandJoint(o,v);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.rotation,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}let h=o.joints["index-finger-tip"],d=o.joints["thumb-tip"],u=h.position.distanceTo(d.position),p=.02,f=.005;o.inputState.pinching&&u>p+f?(o.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!o.inputState.pinching&&u<=p-f&&(o.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else c!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,i),s!==null&&(c.matrix.fromArray(s.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,s.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(s.linearVelocity)):c.hasLinearVelocity=!1,s.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(s.angularVelocity)):c.hasAngularVelocity=!1));l!==null&&(r=t.getPose(e.targetRaySpace,i),r===null&&s!==null&&(r=s),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,this.dispatchEvent(yp)))}return l!==null&&(l.visible=r!==null),c!==null&&(c.visible=s!==null),o!==null&&(o.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new Yt;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},ts=class n{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new Ce(e),this.density=t}clone(){return new n(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}};var ns=class extends St{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Ut,this.environmentIntensity=1,this.environmentRotation=new Ut,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}};var n0=new D;var i0=new D,r0=new D,s0=new D,a0=new ue,o0=new ue,l0=new Ne,c0=new D,h0=new D,u0=new D,d0=new ue,p0=new ue,f0=new ue;var m0=new D,g0=new D;var v0=new D,x0=new Ke,_0=new Ke,y0=new D,M0=new Ne,b0=new D,S0=new Jt,T0=new Ne,w0=new hi;var E0=new Ne,A0=new Ne;var C0=new Ne,R0=new Ne;var P0=new rn,I0=new Ne,L0=new Je,D0=new Jt;var cl=new D,Mp=new D,bp=new Oe,yn=class{constructor(e=new D(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,r){return this.normal.set(e,t,i),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let r=cl.subVectors(i,t).cross(Mp.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let i=e.delta(cl),r=this.normal.dot(i);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let s=-(e.start.dot(this.normal)+this.constant)/r;return s<0||s>1?null:t.copy(e.start).addScaledVector(i,s)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||bp.getNormalMatrix(e),r=this.coplanarPoint(cl).applyMatrix4(e),s=this.normal.applyMatrix3(i).normalize();return this.constant=-r.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},Ci=new Jt,Sp=new ue(.5,.5),$s=new D,ui=class{constructor(e=new yn,t=new yn,i=new yn,r=new yn,s=new yn,a=new yn){this.planes=[e,t,i,r,s,a]}set(e,t,i,r,s,a){let l=this.planes;return l[0].copy(e),l[1].copy(t),l[2].copy(i),l[3].copy(r),l[4].copy(s),l[5].copy(a),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=2e3,i=!1){let r=this.planes,s=e.elements,a=s[0],l=s[1],c=s[2],o=s[3],h=s[4],d=s[5],u=s[6],p=s[7],f=s[8],v=s[9],m=s[10],g=s[11],x=s[12],y=s[13],M=s[14],A=s[15];if(r[0].setComponents(o-a,p-h,g-f,A-x).normalize(),r[1].setComponents(o+a,p+h,g+f,A+x).normalize(),r[2].setComponents(o+l,p+d,g+v,A+y).normalize(),r[3].setComponents(o-l,p-d,g-v,A-y).normalize(),i)r[4].setComponents(c,u,m,M).normalize(),r[5].setComponents(o-c,p-u,g-m,A-M).normalize();else if(r[4].setComponents(o-c,p-u,g-m,A-M).normalize(),t===Wn)r[5].setComponents(o+c,p+u,g+m,A+M).normalize();else{if(t!==Zr)throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);r[5].setComponents(c,u,m,M).normalize()}return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Ci.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Ci.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Ci)}intersectsSprite(e){Ci.center.set(0,0,0);let t=Sp.distanceTo(e.center);return Ci.radius=.7071067811865476+t,Ci.applyMatrix4(e.matrixWorld),this.intersectsSphere(Ci)}intersectsSphere(e){let t=this.planes,i=e.center,r=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(i)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let r=t[i];if($s.x=r.normal.x>0?e.max.x:e.min.x,$s.y=r.normal.y>0?e.max.y:e.min.y,$s.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint($s)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},xn=new Ne,_n=new ui,_a=class n{constructor(){this.coordinateSystem=Wn}intersectsObject(e,t){if(!t.isArrayCamera||t.cameras.length===0)return!1;for(let i=0;i<t.cameras.length;i++){let r=t.cameras[i];if(xn.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),_n.setFromProjectionMatrix(xn,r.coordinateSystem,r.reversedDepth),_n.intersectsObject(e))return!0}return!1}intersectsSprite(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let i=0;i<t.cameras.length;i++){let r=t.cameras[i];if(xn.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),_n.setFromProjectionMatrix(xn,r.coordinateSystem,r.reversedDepth),_n.intersectsSprite(e))return!0}return!1}intersectsSphere(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let i=0;i<t.cameras.length;i++){let r=t.cameras[i];if(xn.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),_n.setFromProjectionMatrix(xn,r.coordinateSystem,r.reversedDepth),_n.intersectsSphere(e))return!0}return!1}intersectsBox(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let i=0;i<t.cameras.length;i++){let r=t.cameras[i];if(xn.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),_n.setFromProjectionMatrix(xn,r.coordinateSystem,r.reversedDepth),_n.intersectsBox(e))return!0}return!1}containsPoint(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let i=0;i<t.cameras.length;i++){let r=t.cameras[i];if(xn.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),_n.setFromProjectionMatrix(xn,r.coordinateSystem,r.reversedDepth),_n.containsPoint(e))return!0}return!1}clone(){return new n}};var Ml=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(e,t,i,r){let s=this.pool,a=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let l=s[this.index];a.push(l),this.index++,l.start=e,l.count=t,l.z=i,l.index=r}reset(){this.list.length=0,this.index=0}},U0=new Ne,N0=new Ce(1,1,1),F0=new ui,O0=new _a,B0=new rn,k0=new Jt,z0=new D,G0=new D,V0=new D,H0=new Ml,W0=new Je;var j0=new D,X0=new D,q0=new Ne,Y0=new hi,Z0=new Jt,J0=new D,K0=new D;var $0=new D,Q0=new D;var di=class extends wn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Ce(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},bh=new Ne,bl=new hi,Qs=new Jt,ea=new D,En=class extends St{constructor(e=new Ye,t=new di){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let i=this.geometry,r=this.matrixWorld,s=e.params.Points.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Qs.copy(i.boundingSphere),Qs.applyMatrix4(r),Qs.radius+=s,e.ray.intersectsSphere(Qs)===!1)return;bh.copy(r).invert(),bl.copy(e.ray).applyMatrix4(bh);let l=s/((this.scale.x+this.scale.y+this.scale.z)/3),c=l*l,o=i.index,h=i.attributes.position;if(o!==null)for(let d=Math.max(0,a.start),u=Math.min(o.count,a.start+a.count);d<u;d++){let p=o.getX(d);ea.fromBufferAttribute(h,p),Sh(ea,p,c,r,e,t,this)}else for(let d=Math.max(0,a.start),u=Math.min(h.count,a.start+a.count);d<u;d++)ea.fromBufferAttribute(h,d),Sh(ea,d,c,r,e,t,this)}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let i=e[t[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=i.length;r<s;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function Sh(n,e,t,i,r,s,a){let l=bl.distanceSqToPoint(n);if(l<t){let c=new D;bl.closestPointToPoint(n,c),c.applyMatrix4(i);let o=r.ray.origin.distanceTo(c);if(o<r.near||o>r.far)return;s.push({distance:o,distanceToRay:Math.sqrt(l),point:c,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}var Nt=class extends Wt{constructor(e,t,i,r,s,a,l,c,o){super(e,t,i,r,s,a,l,c,o),this.isCanvasTexture=!0,this.needsUpdate=!0}},is=class extends Wt{constructor(e,t,i=1014,r,s,a,l=1003,c=1003,o,h=1026,d=1){if(h!==Ms&&h!==1027)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");super({width:e,height:t,depth:d},r,s,a,l,c,h,i,o),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new cr(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},rs=class extends Wt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},ya=class n extends Ye{constructor(e=1,t=1,i=4,r=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:i,radialSegments:r,heightSegments:s},t=Math.max(0,t),i=Math.max(1,Math.floor(i)),r=Math.max(3,Math.floor(r)),s=Math.max(1,Math.floor(s));let a=[],l=[],c=[],o=[],h=t/2,d=Math.PI/2*e,u=t,p=2*d+u,f=2*i+s,v=r+1,m=new D,g=new D;for(let x=0;x<=f;x++){let y=0,M=0,A=0,S=0;if(x<=i){let I=x/i,H=I*Math.PI/2;M=-h-e*Math.cos(H),A=e*Math.sin(H),S=-e*Math.cos(H),y=I*d}else if(x<=i+s){let I=(x-i)/s;M=I*t-h,A=e,S=0,y=d+I*u}else{let I=(x-i-s)/i,H=I*Math.PI/2;M=h+e*Math.sin(H),A=e*Math.cos(H),S=e*Math.sin(H),y=d+u+I*d}let R=Math.max(0,Math.min(1,y/p)),L=0;x===0?L=.5/r:x===f&&(L=-.5/r);for(let I=0;I<=r;I++){let H=I/r,J=H*Math.PI*2,G=Math.sin(J),te=Math.cos(J);g.x=-A*te,g.y=M,g.z=A*G,l.push(g.x,g.y,g.z),m.set(-A*te,S,A*G),m.normalize(),c.push(m.x,m.y,m.z),o.push(H+L,R)}if(x>0){let I=(x-1)*v;for(let H=0;H<r;H++){let J=I+H,G=I+H+1,te=x*v+H,O=x*v+H+1;a.push(J,G,te),a.push(G,O,te)}}}this.setIndex(a),this.setAttribute("position",new Te(l,3)),this.setAttribute("normal",new Te(c,3)),this.setAttribute("uv",new Te(o,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}},pr=class n extends Ye{constructor(e=1,t=32,i=0,r=2*Math.PI){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:r},t=Math.max(3,t);let s=[],a=[],l=[],c=[],o=new D,h=new ue;a.push(0,0,0),l.push(0,0,1),c.push(.5,.5);for(let d=0,u=3;d<=t;d++,u+=3){let p=i+d/t*r;o.x=e*Math.cos(p),o.y=e*Math.sin(p),a.push(o.x,o.y,o.z),l.push(0,0,1),h.x=(a[u]/e+1)/2,h.y=(a[u+1]/e+1)/2,c.push(h.x,h.y)}for(let d=1;d<=t;d++)s.push(d,d+1,0);this.setIndex(s),this.setAttribute("position",new Te(a,3)),this.setAttribute("normal",new Te(l,3)),this.setAttribute("uv",new Te(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Ii=class n extends Ye{constructor(e=1,t=1,i=1,r=32,s=1,a=!1,l=0,c=2*Math.PI){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:r,heightSegments:s,openEnded:a,thetaStart:l,thetaLength:c};let o=this;r=Math.floor(r),s=Math.floor(s);let h=[],d=[],u=[],p=[],f=0,v=[],m=i/2,g=0;function x(y){let M=f,A=new ue,S=new D,R=0,L=y===!0?e:t,I=y===!0?1:-1;for(let J=1;J<=r;J++)d.push(0,m*I,0),u.push(0,I,0),p.push(.5,.5),f++;let H=f;for(let J=0;J<=r;J++){let G=J/r*c+l,te=Math.cos(G),O=Math.sin(G);S.x=L*O,S.y=m*I,S.z=L*te,d.push(S.x,S.y,S.z),u.push(0,I,0),A.x=.5*te+.5,A.y=.5*O*I+.5,p.push(A.x,A.y),f++}for(let J=0;J<r;J++){let G=M+J,te=H+J;y===!0?h.push(te,te+1,G):h.push(te+1,te,G),R+=3}o.addGroup(g,R,y===!0?1:2),g+=R}(function(){let y=new D,M=new D,A=0,S=(t-e)/i;for(let R=0;R<=s;R++){let L=[],I=R/s,H=I*(t-e)+e;for(let J=0;J<=r;J++){let G=J/r,te=G*c+l,O=Math.sin(te),U=Math.cos(te);M.x=H*O,M.y=-I*i+m,M.z=H*U,d.push(M.x,M.y,M.z),y.set(O,S,U).normalize(),u.push(y.x,y.y,y.z),p.push(G,1-I),L.push(f++)}v.push(L)}for(let R=0;R<r;R++)for(let L=0;L<s;L++){let I=v[L][R],H=v[L+1][R],J=v[L+1][R+1],G=v[L][R+1];(e>0||L!==0)&&(h.push(I,H,G),A+=3),(t>0||L!==s-1)&&(h.push(H,J,G),A+=3)}o.addGroup(g,A,0),g+=A})(),a===!1&&(e>0&&x(!0),t>0&&x(!1)),this.setIndex(h),this.setAttribute("position",new Te(d,3)),this.setAttribute("normal",new Te(u,3)),this.setAttribute("uv",new Te(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Ma=class n extends Ii{constructor(e=1,t=1,i=32,r=1,s=!1,a=0,l=2*Math.PI){super(0,e,t,i,r,s,a,l),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:r,openEnded:s,thetaStart:a,thetaLength:l}}static fromJSON(e){return new n(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},pi=class n extends Ye{constructor(e=[],t=[],i=1,r=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:r};let s=[],a=[];function l(p,f,v,m){let g=m+1,x=[];for(let y=0;y<=g;y++){x[y]=[];let M=p.clone().lerp(v,y/g),A=f.clone().lerp(v,y/g),S=g-y;for(let R=0;R<=S;R++)x[y][R]=R===0&&y===g?M:M.clone().lerp(A,R/S)}for(let y=0;y<g;y++)for(let M=0;M<2*(g-y)-1;M++){let A=Math.floor(M/2);M%2==0?(c(x[y][A+1]),c(x[y+1][A]),c(x[y][A])):(c(x[y][A+1]),c(x[y+1][A+1]),c(x[y+1][A]))}}function c(p){s.push(p.x,p.y,p.z)}function o(p,f){let v=3*p;f.x=e[v+0],f.y=e[v+1],f.z=e[v+2]}function h(p,f,v,m){m<0&&p.x===1&&(a[f]=p.x-1),v.x===0&&v.z===0&&(a[f]=m/2/Math.PI+.5)}function d(p){return Math.atan2(p.z,-p.x)}function u(p){return Math.atan2(-p.y,Math.sqrt(p.x*p.x+p.z*p.z))}(function(p){let f=new D,v=new D,m=new D;for(let g=0;g<t.length;g+=3)o(t[g+0],f),o(t[g+1],v),o(t[g+2],m),l(f,v,m,p)})(r),(function(p){let f=new D;for(let v=0;v<s.length;v+=3)f.x=s[v+0],f.y=s[v+1],f.z=s[v+2],f.normalize().multiplyScalar(p),s[v+0]=f.x,s[v+1]=f.y,s[v+2]=f.z})(i),(function(){let p=new D;for(let f=0;f<s.length;f+=3){p.x=s[f+0],p.y=s[f+1],p.z=s[f+2];let v=d(p)/2/Math.PI+.5,m=u(p)/Math.PI+.5;a.push(v,1-m)}(function(){let f=new D,v=new D,m=new D,g=new D,x=new ue,y=new ue,M=new ue;for(let A=0,S=0;A<s.length;A+=9,S+=6){f.set(s[A+0],s[A+1],s[A+2]),v.set(s[A+3],s[A+4],s[A+5]),m.set(s[A+6],s[A+7],s[A+8]),x.set(a[S+0],a[S+1]),y.set(a[S+2],a[S+3]),M.set(a[S+4],a[S+5]),g.copy(f).add(v).add(m).divideScalar(3);let R=d(g);h(x,S+0,f,R),h(y,S+2,v,R),h(M,S+4,m,R)}})(),(function(){for(let f=0;f<a.length;f+=6){let v=a[f+0],m=a[f+2],g=a[f+4],x=Math.max(v,m,g),y=Math.min(v,m,g);x>.9&&y<.1&&(v<.2&&(a[f+0]+=1),m<.2&&(a[f+2]+=1),g<.2&&(a[f+4]+=1))}})()})(),this.setAttribute("position",new Te(s,3)),this.setAttribute("normal",new Te(s.slice(),3)),this.setAttribute("uv",new Te(a,2)),r===0?this.computeVertexNormals():this.normalizeNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.vertices,e.indices,e.radius,e.details)}},fr=class n extends pi{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2,r=1/i;super([-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-r,-i,0,-r,i,0,r,-i,0,r,i,-r,-i,0,-r,i,0,r,-i,0,r,i,0,-i,0,-r,i,0,-r,-i,0,r,i,0,r],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],e,t),this.type="DodecahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},ta=new D,na=new D,hl=new D,ia=new Vn,ba=class extends Ye{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let r=Math.pow(10,4),s=Math.cos(ca*t),a=e.getIndex(),l=e.getAttribute("position"),c=a?a.count:l.count,o=[0,0,0],h=["a","b","c"],d=new Array(3),u={},p=[];for(let f=0;f<c;f+=3){a?(o[0]=a.getX(f),o[1]=a.getX(f+1),o[2]=a.getX(f+2)):(o[0]=f,o[1]=f+1,o[2]=f+2);let{a:v,b:m,c:g}=ia;if(v.fromBufferAttribute(l,o[0]),m.fromBufferAttribute(l,o[1]),g.fromBufferAttribute(l,o[2]),ia.getNormal(hl),d[0]=`${Math.round(v.x*r)},${Math.round(v.y*r)},${Math.round(v.z*r)}`,d[1]=`${Math.round(m.x*r)},${Math.round(m.y*r)},${Math.round(m.z*r)}`,d[2]=`${Math.round(g.x*r)},${Math.round(g.y*r)},${Math.round(g.z*r)}`,d[0]!==d[1]&&d[1]!==d[2]&&d[2]!==d[0])for(let x=0;x<3;x++){let y=(x+1)%3,M=d[x],A=d[y],S=ia[h[x]],R=ia[h[y]],L=`${M}_${A}`,I=`${A}_${M}`;I in u&&u[I]?(hl.dot(u[I].normal)<=s&&(p.push(S.x,S.y,S.z),p.push(R.x,R.y,R.z)),u[I]=null):L in u||(u[L]={index0:o[x],index1:o[y],normal:hl.clone()})}}for(let f in u)if(u[f]){let{index0:v,index1:m}=u[f];ta.fromBufferAttribute(l,v),na.fromBufferAttribute(l,m),p.push(ta.x,ta.y,ta.z),p.push(na.x,na.y,na.z)}this.setAttribute("position",new Te(p,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}},Kt=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){console.warn("THREE.Curve: .getPoint() not implemented.")}getPointAt(e,t){let i=this.getUtoTmapping(e);return this.getPoint(i,t)}getPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return t}getSpacedPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPointAt(i/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],i,r=this.getPoint(0),s=0;t.push(0);for(let a=1;a<=e;a++)i=this.getPoint(a/e),s+=i.distanceTo(r),t.push(s),r=i;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let i=this.getLengths(),r=0,s=i.length,a;a=t||e*i[s-1];let l,c=0,o=s-1;for(;c<=o;)if(r=Math.floor(c+(o-c)/2),l=i[r]-a,l<0)c=r+1;else{if(!(l>0)){o=r;break}o=r-1}if(r=o,i[r]===a)return r/(s-1);let h=i[r];return(r+(a-h)/(i[r+1]-h))/(s-1)}getTangent(e,t){let r=e-1e-4,s=e+1e-4;r<0&&(r=0),s>1&&(s=1);let a=this.getPoint(r),l=this.getPoint(s),c=t||(a.isVector2?new ue:new D);return c.copy(l).sub(a).normalize(),c}getTangentAt(e,t){let i=this.getUtoTmapping(e);return this.getTangent(i,t)}computeFrenetFrames(e,t=!1){let i=new D,r=[],s=[],a=[],l=new D,c=new Ne;for(let p=0;p<=e;p++){let f=p/e;r[p]=this.getTangentAt(f,new D)}s[0]=new D,a[0]=new D;let o=Number.MAX_VALUE,h=Math.abs(r[0].x),d=Math.abs(r[0].y),u=Math.abs(r[0].z);h<=o&&(o=h,i.set(1,0,0)),d<=o&&(o=d,i.set(0,1,0)),u<=o&&i.set(0,0,1),l.crossVectors(r[0],i).normalize(),s[0].crossVectors(r[0],l),a[0].crossVectors(r[0],s[0]);for(let p=1;p<=e;p++){if(s[p]=s[p-1].clone(),a[p]=a[p-1].clone(),l.crossVectors(r[p-1],r[p]),l.length()>Number.EPSILON){l.normalize();let f=Math.acos(He(r[p-1].dot(r[p]),-1,1));s[p].applyMatrix4(c.makeRotationAxis(l,f))}a[p].crossVectors(r[p],s[p])}if(t===!0){let p=Math.acos(He(s[0].dot(s[e]),-1,1));p/=e,r[0].dot(l.crossVectors(s[0],s[e]))>0&&(p=-p);for(let f=1;f<=e;f++)s[f].applyMatrix4(c.makeRotationAxis(r[f],p*f)),a[f].crossVectors(r[f],s[f])}return{tangents:r,normals:s,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},mr=class extends Kt{constructor(e=0,t=0,i=1,r=1,s=0,a=2*Math.PI,l=!1,c=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=i,this.yRadius=r,this.aStartAngle=s,this.aEndAngle=a,this.aClockwise=l,this.aRotation=c}getPoint(e,t=new ue){let i=t,r=2*Math.PI,s=this.aEndAngle-this.aStartAngle,a=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=r;for(;s>r;)s-=r;s<Number.EPSILON&&(s=a?0:r),this.aClockwise!==!0||a||(s===r?s=-r:s-=r);let l=this.aStartAngle+e*s,c=this.aX+this.xRadius*Math.cos(l),o=this.aY+this.yRadius*Math.sin(l);if(this.aRotation!==0){let h=Math.cos(this.aRotation),d=Math.sin(this.aRotation),u=c-this.aX,p=o-this.aY;c=u*h-p*d+this.aX,o=u*d+p*h+this.aY}return i.set(c,o)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Sa=class extends mr{constructor(e,t,i,r,s,a){super(e,t,i,i,r,s,a),this.isArcCurve=!0,this.type="ArcCurve"}};function _c(){let n=0,e=0,t=0,i=0;function r(s,a,l,c){n=s,e=l,t=-3*s+3*a-2*l-c,i=2*s-2*a+l+c}return{initCatmullRom:function(s,a,l,c,o){r(a,l,o*(l-s),o*(c-a))},initNonuniformCatmullRom:function(s,a,l,c,o,h,d){let u=(a-s)/o-(l-s)/(o+h)+(l-a)/h,p=(l-a)/h-(c-a)/(h+d)+(c-l)/d;u*=h,p*=h,r(a,l,u,p)},calc:function(s){let a=s*s;return n+e*s+t*a+i*(a*s)}}}var ra=new D,ul=new _c,dl=new _c,pl=new _c,gr=class extends Kt{constructor(e=[],t=!1,i="centripetal",r=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=i,this.tension=r}getPoint(e,t=new D){let i=t,r=this.points,s=r.length,a=(s-(this.closed?0:1))*e,l,c,o=Math.floor(a),h=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/s)+1)*s:h===0&&o===s-1&&(o=s-2,h=1),this.closed||o>0?l=r[(o-1)%s]:(ra.subVectors(r[0],r[1]).add(r[0]),l=ra);let d=r[o%s],u=r[(o+1)%s];if(this.closed||o+2<s?c=r[(o+2)%s]:(ra.subVectors(r[s-1],r[s-2]).add(r[s-1]),c=ra),this.curveType==="centripetal"||this.curveType==="chordal"){let p=this.curveType==="chordal"?.5:.25,f=Math.pow(l.distanceToSquared(d),p),v=Math.pow(d.distanceToSquared(u),p),m=Math.pow(u.distanceToSquared(c),p);v<1e-4&&(v=1),f<1e-4&&(f=v),m<1e-4&&(m=v),ul.initNonuniformCatmullRom(l.x,d.x,u.x,c.x,f,v,m),dl.initNonuniformCatmullRom(l.y,d.y,u.y,c.y,f,v,m),pl.initNonuniformCatmullRom(l.z,d.z,u.z,c.z,f,v,m)}else this.curveType==="catmullrom"&&(ul.initCatmullRom(l.x,d.x,u.x,c.x,this.tension),dl.initCatmullRom(l.y,d.y,u.y,c.y,this.tension),pl.initCatmullRom(l.z,d.z,u.z,c.z,this.tension));return i.set(ul.calc(h),dl.calc(h),pl.calc(h)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let r=e.points[t];this.points.push(r.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let r=this.points[t];e.points.push(r.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let r=e.points[t];this.points.push(new D().fromArray(r))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function Th(n,e,t,i,r){let s=.5*(i-e),a=.5*(r-t),l=n*n;return(2*t-2*i+s+a)*(n*l)+(-3*t+3*i-2*s-a)*l+s*n+t}function jr(n,e,t,i){return(function(r,s){let a=1-r;return a*a*s})(n,e)+(function(r,s){return 2*(1-r)*r*s})(n,t)+(function(r,s){return r*r*s})(n,i)}function Xr(n,e,t,i,r){return(function(s,a){let l=1-s;return l*l*l*a})(n,e)+(function(s,a){let l=1-s;return 3*l*l*s*a})(n,t)+(function(s,a){return 3*(1-s)*s*s*a})(n,i)+(function(s,a){return s*s*s*a})(n,r)}var ss=class extends Kt{constructor(e=new ue,t=new ue,i=new ue,r=new ue){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=i,this.v3=r}getPoint(e,t=new ue){let i=t,r=this.v0,s=this.v1,a=this.v2,l=this.v3;return i.set(Xr(e,r.x,s.x,a.x,l.x),Xr(e,r.y,s.y,a.y,l.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ta=class extends Kt{constructor(e=new D,t=new D,i=new D,r=new D){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=i,this.v3=r}getPoint(e,t=new D){let i=t,r=this.v0,s=this.v1,a=this.v2,l=this.v3;return i.set(Xr(e,r.x,s.x,a.x,l.x),Xr(e,r.y,s.y,a.y,l.y),Xr(e,r.z,s.z,a.z,l.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},as=class extends Kt{constructor(e=new ue,t=new ue){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new ue){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new ue){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},wa=class extends Kt{constructor(e=new D,t=new D){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new D){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new D){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},os=class extends Kt{constructor(e=new ue,t=new ue,i=new ue){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new ue){let i=t,r=this.v0,s=this.v1,a=this.v2;return i.set(jr(e,r.x,s.x,a.x),jr(e,r.y,s.y,a.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ls=class extends Kt{constructor(e=new D,t=new D,i=new D){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new D){let i=t,r=this.v0,s=this.v1,a=this.v2;return i.set(jr(e,r.x,s.x,a.x),jr(e,r.y,s.y,a.y),jr(e,r.z,s.z,a.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},cs=class extends Kt{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new ue){let i=t,r=this.points,s=(r.length-1)*e,a=Math.floor(s),l=s-a,c=r[a===0?a:a-1],o=r[a],h=r[a>r.length-2?r.length-1:a+1],d=r[a>r.length-3?r.length-1:a+2];return i.set(Th(l,c.x,o.x,h.x,d.x),Th(l,c.y,o.y,h.y,d.y)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let r=e.points[t];this.points.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let r=this.points[t];e.points.push(r.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let r=e.points[t];this.points.push(new ue().fromArray(r))}return this}},Ea=Object.freeze({__proto__:null,ArcCurve:Sa,CatmullRomCurve3:gr,CubicBezierCurve:ss,CubicBezierCurve3:Ta,EllipseCurve:mr,LineCurve:as,LineCurve3:wa,QuadraticBezierCurve:os,QuadraticBezierCurve3:ls,SplineCurve:cs}),Aa=class extends Kt{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let i=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Ea[i](t,e))}return this}getPoint(e,t){let i=e*this.getLength(),r=this.getCurveLengths(),s=0;for(;s<r.length;){if(r[s]>=i){let a=r[s]-i,l=this.curves[s],c=l.getLength(),o=c===0?0:1-a/c;return l.getPointAt(o,t)}s++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let i=0,r=this.curves.length;i<r;i++)t+=this.curves[i].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],i;for(let r=0,s=this.curves;r<s.length;r++){let a=s[r],l=a.isEllipseCurve?2*e:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,c=a.getPoints(l);for(let o=0;o<c.length;o++){let h=c[o];i&&i.equals(h)||(t.push(h),i=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let r=e.curves[t];this.curves.push(r.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,i=this.curves.length;t<i;t++){let r=this.curves[t];e.curves.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let r=e.curves[t];this.curves.push(new Ea[r.type]().fromJSON(r))}return this}},hs=class extends Aa{constructor(e){super(),this.type="Path",this.currentPoint=new ue,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,i=e.length;t<i;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let i=new as(this.currentPoint.clone(),new ue(e,t));return this.curves.push(i),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,i,r){let s=new os(this.currentPoint.clone(),new ue(e,t),new ue(i,r));return this.curves.push(s),this.currentPoint.set(i,r),this}bezierCurveTo(e,t,i,r,s,a){let l=new ss(this.currentPoint.clone(),new ue(e,t),new ue(i,r),new ue(s,a));return this.curves.push(l),this.currentPoint.set(s,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),i=new cs(t);return this.curves.push(i),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,i,r,s,a){let l=this.currentPoint.x,c=this.currentPoint.y;return this.absarc(e+l,t+c,i,r,s,a),this}absarc(e,t,i,r,s,a){return this.absellipse(e,t,i,i,r,s,a),this}ellipse(e,t,i,r,s,a,l,c){let o=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+o,t+h,i,r,s,a,l,c),this}absellipse(e,t,i,r,s,a,l,c){let o=new mr(e,t,i,r,s,a,l,c);if(this.curves.length>0){let d=o.getPoint(0);d.equals(this.currentPoint)||this.lineTo(d.x,d.y)}this.curves.push(o);let h=o.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},us=class extends hs{constructor(e){super(e),this.uuid=wr(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let i=0,r=this.holes.length;i<r;i++)t[i]=this.holes[i].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let r=e.holes[t];this.holes.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,i=this.holes.length;t<i;t++){let r=this.holes[t];e.holes.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let r=e.holes[t];this.holes.push(new hs().fromJSON(r))}return this}};function Tp(n,e,t=2){let i=e&&e.length,r=i?e[0]*t:n.length,s=wh(n,0,r,t,!0),a=[];if(!s||s.next===s.prev)return a;let l,c,o;if(i&&(s=(function(h,d,u,p){let f=[];for(let v=0,m=d.length;v<m;v++){let g=wh(h,d[v]*p,v<m-1?d[v+1]*p:h.length,p,!1);g===g.next&&(g.steiner=!0),f.push(Lp(g))}f.sort(Rp);for(let v=0;v<f.length;v++)u=Pp(f[v],u);return u})(n,e,s,t)),n.length>80*t){l=1/0,c=1/0;let h=-1/0,d=-1/0;for(let u=t;u<r;u+=t){let p=n[u],f=n[u+1];p<l&&(l=p),f<c&&(c=f),p>h&&(h=p),f>d&&(d=f)}o=Math.max(h-l,d-c),o=o!==0?32767/o:0}return ds(s,a,t,l,c,o,0),a}function wh(n,e,t,i,r){let s;if(r===(function(a,l,c,o){let h=0;for(let d=l,u=c-o;d<c;d+=o)h+=(a[u]-a[d])*(a[d+1]+a[u+1]),u=d;return h})(n,e,t,i)>0)for(let a=e;a<t;a+=i)s=Eh(a/i|0,n[a],n[a+1],s);else for(let a=t-i;a>=e;a-=i)s=Eh(a/i|0,n[a],n[a+1],s);return s&&vr(s,s.next)&&(fs(s),s=s.next),s}function Li(n,e){if(!n)return n;e||(e=n);let t,i=n;do if(t=!1,i.steiner||!vr(i,i.next)&&lt(i.prev,i,i.next)!==0)i=i.next;else{if(fs(i),i=e=i.prev,i===i.next)break;t=!0}while(t||i!==e);return e}function ds(n,e,t,i,r,s,a){if(!n)return;!a&&s&&(function(c,o,h,d){let u=c;do u.z===0&&(u.z=Sl(u.x,u.y,o,h,d)),u.prevZ=u.prev,u.nextZ=u.next,u=u.next;while(u!==c);u.prevZ.nextZ=null,u.prevZ=null,(function(p){let f,v=1;do{let m,g=p;p=null;let x=null;for(f=0;g;){f++;let y=g,M=0;for(let S=0;S<v&&(M++,y=y.nextZ,y);S++);let A=v;for(;M>0||A>0&&y;)M!==0&&(A===0||!y||g.z<=y.z)?(m=g,g=g.nextZ,M--):(m=y,y=y.nextZ,A--),x?x.nextZ=m:p=m,m.prevZ=x,x=m;g=y}x.nextZ=null,v*=2}while(f>1)})(u)})(n,i,r,s);let l=n;for(;n.prev!==n.next;){let c=n.prev,o=n.next;if(s?Ep(n,i,r,s):wp(n))e.push(c.i,n.i,o.i),fs(n),n=o.next,l=o.next;else if((n=o)===l){a?a===1?ds(n=Ap(Li(n),e),e,t,i,r,s,2):a===2&&Cp(n,e,t,i,r,s):ds(Li(n),e,t,i,r,s,1);break}}}function wp(n){let e=n.prev,t=n,i=n.next;if(lt(e,t,i)>=0)return!1;let r=e.x,s=t.x,a=i.x,l=e.y,c=t.y,o=i.y,h=Math.min(r,s,a),d=Math.min(l,c,o),u=Math.max(r,s,a),p=Math.max(l,c,o),f=i.next;for(;f!==e;){if(f.x>=h&&f.x<=u&&f.y>=d&&f.y<=p&&Wr(r,l,s,c,a,o,f.x,f.y)&&lt(f.prev,f,f.next)>=0)return!1;f=f.next}return!0}function Ep(n,e,t,i){let r=n.prev,s=n,a=n.next;if(lt(r,s,a)>=0)return!1;let l=r.x,c=s.x,o=a.x,h=r.y,d=s.y,u=a.y,p=Math.min(l,c,o),f=Math.min(h,d,u),v=Math.max(l,c,o),m=Math.max(h,d,u),g=Sl(p,f,e,t,i),x=Sl(v,m,e,t,i),y=n.prevZ,M=n.nextZ;for(;y&&y.z>=g&&M&&M.z<=x;){if(y.x>=p&&y.x<=v&&y.y>=f&&y.y<=m&&y!==r&&y!==a&&Wr(l,h,c,d,o,u,y.x,y.y)&&lt(y.prev,y,y.next)>=0||(y=y.prevZ,M.x>=p&&M.x<=v&&M.y>=f&&M.y<=m&&M!==r&&M!==a&&Wr(l,h,c,d,o,u,M.x,M.y)&&lt(M.prev,M,M.next)>=0))return!1;M=M.nextZ}for(;y&&y.z>=g;){if(y.x>=p&&y.x<=v&&y.y>=f&&y.y<=m&&y!==r&&y!==a&&Wr(l,h,c,d,o,u,y.x,y.y)&&lt(y.prev,y,y.next)>=0)return!1;y=y.prevZ}for(;M&&M.z<=x;){if(M.x>=p&&M.x<=v&&M.y>=f&&M.y<=m&&M!==r&&M!==a&&Wr(l,h,c,d,o,u,M.x,M.y)&&lt(M.prev,M,M.next)>=0)return!1;M=M.nextZ}return!0}function Ap(n,e){let t=n;do{let i=t.prev,r=t.next.next;!vr(i,r)&&Du(i,t,t.next,r)&&ps(i,r)&&ps(r,i)&&(e.push(i.i,t.i,r.i),fs(t),fs(t.next),t=n=r),t=t.next}while(t!==n);return Li(t)}function Cp(n,e,t,i,r,s){let a=n;do{let l=a.next.next;for(;l!==a.prev;){if(a.i!==l.i&&Dp(a,l)){let c=Uu(a,l);return a=Li(a,a.next),c=Li(c,c.next),ds(a,e,t,i,r,s,0),void ds(c,e,t,i,r,s,0)}l=l.next}a=a.next}while(a!==n)}function Rp(n,e){let t=n.x-e.x;return t===0&&(t=n.y-e.y,t===0)&&(t=(n.next.y-n.y)/(n.next.x-n.x)-(e.next.y-e.y)/(e.next.x-e.x)),t}function Pp(n,e){let t=(function(r,s){let a=s,l=r.x,c=r.y,o,h=-1/0;if(vr(r,a))return a;do{if(vr(r,a.next))return a.next;if(c<=a.y&&c>=a.next.y&&a.next.y!==a.y){let v=a.x+(c-a.y)*(a.next.x-a.x)/(a.next.y-a.y);if(v<=l&&v>h&&(h=v,o=a.x<a.next.x?a:a.next,v===l))return o}a=a.next}while(a!==s);if(!o)return null;let d=o,u=o.x,p=o.y,f=1/0;a=o;do{if(l>=a.x&&a.x>=u&&l!==a.x&&Lu(c<p?l:h,c,u,p,c<p?h:l,c,a.x,a.y)){let v=Math.abs(c-a.y)/(l-a.x);ps(a,r)&&(v<f||v===f&&(a.x>o.x||a.x===o.x&&Ip(o,a)))&&(o=a,f=v)}a=a.next}while(a!==d);return o})(n,e);if(!t)return e;let i=Uu(t,n);return Li(i,i.next),Li(t,t.next)}function Ip(n,e){return lt(n.prev,n,e.prev)<0&&lt(e.next,n,n.next)<0}function Sl(n,e,t,i,r){return(n=1431655765&((n=858993459&((n=252645135&((n=16711935&((n=(n-t)*r|0)|n<<8))|n<<4))|n<<2))|n<<1))|(e=1431655765&((e=858993459&((e=252645135&((e=16711935&((e=(e-i)*r|0)|e<<8))|e<<4))|e<<2))|e<<1))<<1}function Lp(n){let e=n,t=n;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==n);return t}function Lu(n,e,t,i,r,s,a,l){return(r-a)*(e-l)>=(n-a)*(s-l)&&(n-a)*(i-l)>=(t-a)*(e-l)&&(t-a)*(s-l)>=(r-a)*(i-l)}function Wr(n,e,t,i,r,s,a,l){return!(n===a&&e===l)&&Lu(n,e,t,i,r,s,a,l)}function Dp(n,e){return n.next.i!==e.i&&n.prev.i!==e.i&&!(function(t,i){let r=t;do{if(r.i!==t.i&&r.next.i!==t.i&&r.i!==i.i&&r.next.i!==i.i&&Du(r,r.next,t,i))return!0;r=r.next}while(r!==t);return!1})(n,e)&&(ps(n,e)&&ps(e,n)&&(function(t,i){let r=t,s=!1,a=(t.x+i.x)/2,l=(t.y+i.y)/2;do r.y>l!=r.next.y>l&&r.next.y!==r.y&&a<(r.next.x-r.x)*(l-r.y)/(r.next.y-r.y)+r.x&&(s=!s),r=r.next;while(r!==t);return s})(n,e)&&(lt(n.prev,n,e.prev)||lt(n,e.prev,e))||vr(n,e)&&lt(n.prev,n,n.next)>0&&lt(e.prev,e,e.next)>0)}function lt(n,e,t){return(e.y-n.y)*(t.x-e.x)-(e.x-n.x)*(t.y-e.y)}function vr(n,e){return n.x===e.x&&n.y===e.y}function Du(n,e,t,i){let r=aa(lt(n,e,t)),s=aa(lt(n,e,i)),a=aa(lt(t,i,n)),l=aa(lt(t,i,e));return r!==s&&a!==l||!(r!==0||!sa(n,t,e))||!(s!==0||!sa(n,i,e))||!(a!==0||!sa(t,n,i))||!(l!==0||!sa(t,e,i))}function sa(n,e,t){return e.x<=Math.max(n.x,t.x)&&e.x>=Math.min(n.x,t.x)&&e.y<=Math.max(n.y,t.y)&&e.y>=Math.min(n.y,t.y)}function aa(n){return n>0?1:n<0?-1:0}function ps(n,e){return lt(n.prev,n,n.next)<0?lt(n,e,n.next)>=0&&lt(n,n.prev,e)>=0:lt(n,e,n.prev)<0||lt(n,n.next,e)<0}function Uu(n,e){let t=Tl(n.i,n.x,n.y),i=Tl(e.i,e.x,e.y),r=n.next,s=e.prev;return n.next=e,e.prev=n,t.next=r,r.prev=t,i.next=t,t.prev=i,s.next=i,i.prev=s,i}function Eh(n,e,t,i){let r=Tl(n,e,t);return i?(r.next=i.next,r.prev=i,i.next.prev=r,i.next=r):(r.prev=r,r.next=r),r}function fs(n){n.next.prev=n.prev,n.prev.next=n.next,n.prevZ&&(n.prevZ.nextZ=n.nextZ),n.nextZ&&(n.nextZ.prevZ=n.prevZ)}function Tl(n,e,t){return{i:n,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}var wl=class{static triangulate(e,t,i=2){return Tp(e,t,i)}},Mn=class n{static area(e){let t=e.length,i=0;for(let r=t-1,s=0;s<t;r=s++)i+=e[r].x*e[s].y-e[s].x*e[r].y;return .5*i}static isClockWise(e){return n.area(e)<0}static triangulateShape(e,t){let i=[],r=[],s=[];Ah(e),Ch(i,e);let a=e.length;t.forEach(Ah);for(let c=0;c<t.length;c++)r.push(a),a+=t[c].length,Ch(i,t[c]);let l=wl.triangulate(i,r);for(let c=0;c<l.length;c+=3)s.push(l.slice(c,c+3));return s}};function Ah(n){let e=n.length;e>2&&n[e-1].equals(n[0])&&n.pop()}function Ch(n,e){for(let t=0;t<e.length;t++)n.push(e[t].x),n.push(e[t].y)}var Ca=class n extends Ye{constructor(e=new us([new ue(.5,.5),new ue(-.5,.5),new ue(-.5,-.5),new ue(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let i=this,r=[],s=[];for(let l=0,c=e.length;l<c;l++)a(e[l]);function a(l){let c=[],o=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,d=t.depth!==void 0?t.depth:1,u=t.bevelEnabled===void 0||t.bevelEnabled,p=t.bevelThickness!==void 0?t.bevelThickness:.2,f=t.bevelSize!==void 0?t.bevelSize:p-.1,v=t.bevelOffset!==void 0?t.bevelOffset:0,m=t.bevelSegments!==void 0?t.bevelSegments:3,g=t.extrudePath,x=t.UVGenerator!==void 0?t.UVGenerator:Up,y,M,A,S,R,L=!1;g&&(y=g.getSpacedPoints(h),L=!0,u=!1,M=g.computeFrenetFrames(h,!1),A=new D,S=new D,R=new D),u||(m=0,p=0,f=0,v=0);let I=l.extractPoints(o),H=I.shape,J=I.holes;if(!Mn.isClockWise(H)){H=H.reverse();for(let T=0,_=J.length;T<_;T++){let b=J[T];Mn.isClockWise(b)&&(J[T]=b.reverse())}}function G(T){let _=10000000000000001e-36,b=T[0];for(let C=1;C<=T.length;C++){let E=C%T.length,z=T[E],F=z.x-b.x,k=z.y-b.y,j=F*F+k*k,re=Math.max(Math.abs(z.x),Math.abs(z.y),Math.abs(b.x),Math.abs(b.y));j<=_*re*re?(T.splice(E,1),C--):b=z}}G(H),J.forEach(G);let te=J.length,O=H;for(let T=0;T<te;T++){let _=J[T];H=H.concat(_)}function U(T,_,b){return _||console.error("THREE.ExtrudeGeometry: vec does not exist"),T.clone().addScaledVector(_,b)}let B=H.length;function Y(T,_,b){let C,E,z,F=T.x-_.x,k=T.y-_.y,j=b.x-T.x,re=b.y-T.y,Q=F*F+k*k,he=F*re-k*j;if(Math.abs(he)>Number.EPSILON){let me=Math.sqrt(Q),ge=Math.sqrt(j*j+re*re),xe=_.x-k/me,Ae=_.y+F/me,we=((b.x-re/ge-xe)*re-(b.y+j/ge-Ae)*j)/(F*re-k*j);C=xe+F*we-T.x,E=Ae+k*we-T.y;let fe=C*C+E*E;if(fe<=2)return new ue(C,E);z=Math.sqrt(fe/2)}else{let me=!1;F>Number.EPSILON?j>Number.EPSILON&&(me=!0):F<-Number.EPSILON?j<-Number.EPSILON&&(me=!0):Math.sign(k)===Math.sign(re)&&(me=!0),me?(C=-k,E=F,z=Math.sqrt(Q)):(C=F,E=k,z=Math.sqrt(Q/2))}return new ue(C/z,E/z)}let K=[];for(let T=0,_=O.length,b=_-1,C=T+1;T<_;T++,b++,C++)b===_&&(b=0),C===_&&(C=0),K[T]=Y(O[T],O[b],O[C]);let ne=[],oe,ce,q=K.concat();for(let T=0,_=te;T<_;T++){let b=J[T];oe=[];for(let C=0,E=b.length,z=E-1,F=C+1;C<E;C++,z++,F++)z===E&&(z=0),F===E&&(F=0),oe[C]=Y(b[C],b[z],b[F]);ne.push(oe),q=q.concat(oe)}if(m===0)ce=Mn.triangulateShape(O,J);else{let T=[],_=[];for(let b=0;b<m;b++){let C=b/m,E=p*Math.cos(C*Math.PI/2),z=f*Math.sin(C*Math.PI/2)+v;for(let F=0,k=O.length;F<k;F++){let j=U(O[F],K[F],z);ae(j.x,j.y,-E),C===0&&T.push(j)}for(let F=0,k=te;F<k;F++){let j=J[F];oe=ne[F];let re=[];for(let Q=0,he=j.length;Q<he;Q++){let me=U(j[Q],oe[Q],z);ae(me.x,me.y,-E),C===0&&re.push(me)}C===0&&_.push(re)}}ce=Mn.triangulateShape(T,_)}let W=ce.length,Z=f+v;for(let T=0;T<B;T++){let _=u?U(H[T],q[T],Z):H[T];L?(S.copy(M.normals[0]).multiplyScalar(_.x),A.copy(M.binormals[0]).multiplyScalar(_.y),R.copy(y[0]).add(S).add(A),ae(R.x,R.y,R.z)):ae(_.x,_.y,0)}for(let T=1;T<=h;T++)for(let _=0;_<B;_++){let b=u?U(H[_],q[_],Z):H[_];L?(S.copy(M.normals[T]).multiplyScalar(b.x),A.copy(M.binormals[T]).multiplyScalar(b.y),R.copy(y[T]).add(S).add(A),ae(R.x,R.y,R.z)):ae(b.x,b.y,d/h*T)}for(let T=m-1;T>=0;T--){let _=T/m,b=p*Math.cos(_*Math.PI/2),C=f*Math.sin(_*Math.PI/2)+v;for(let E=0,z=O.length;E<z;E++){let F=U(O[E],K[E],C);ae(F.x,F.y,d+b)}for(let E=0,z=J.length;E<z;E++){let F=J[E];oe=ne[E];for(let k=0,j=F.length;k<j;k++){let re=U(F[k],oe[k],C);L?ae(re.x,re.y+y[h-1].y,y[h-1].x+b):ae(re.x,re.y,d+b)}}}function $(T,_){let b=T.length;for(;--b>=0;){let C=b,E=b-1;E<0&&(E=T.length-1);for(let z=0,F=h+2*m;z<F;z++){let k=B*z,j=B*(z+1);w(_+C+k,_+E+k,_+E+j,_+C+j)}}}function ae(T,_,b){c.push(T),c.push(_),c.push(b)}function pe(T,_,b){P(T),P(_),P(b);let C=r.length/3,E=x.generateTopUV(i,r,C-3,C-2,C-1);V(E[0]),V(E[1]),V(E[2])}function w(T,_,b,C){P(T),P(_),P(C),P(_),P(b),P(C);let E=r.length/3,z=x.generateSideWallUV(i,r,E-6,E-3,E-2,E-1);V(z[0]),V(z[1]),V(z[3]),V(z[1]),V(z[2]),V(z[3])}function P(T){r.push(c[3*T+0]),r.push(c[3*T+1]),r.push(c[3*T+2])}function V(T){s.push(T.x),s.push(T.y)}(function(){let T=r.length/3;if(u){let _=0,b=B*_;for(let C=0;C<W;C++){let E=ce[C];pe(E[2]+b,E[1]+b,E[0]+b)}_=h+2*m,b=B*_;for(let C=0;C<W;C++){let E=ce[C];pe(E[0]+b,E[1]+b,E[2]+b)}}else{for(let _=0;_<W;_++){let b=ce[_];pe(b[2],b[1],b[0])}for(let _=0;_<W;_++){let b=ce[_];pe(b[0]+B*h,b[1]+B*h,b[2]+B*h)}}i.addGroup(T,r.length/3-T,0)})(),(function(){let T=r.length/3,_=0;$(O,_),_+=O.length;for(let b=0,C=J.length;b<C;b++){let E=J[b];$(E,_),_+=E.length}i.addGroup(T,r.length/3-T,1)})()}this.setAttribute("position",new Te(r,3)),this.setAttribute("uv",new Te(s,2)),this.computeVertexNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,i,r){if(r.shapes=[],Array.isArray(t))for(let s=0,a=t.length;s<a;s++){let l=t[s];r.shapes.push(l.uuid)}else r.shapes.push(t.uuid);return r.options=Object.assign({},i),i.extrudePath!==void 0&&(r.options.extrudePath=i.extrudePath.toJSON()),r})(this.parameters.shapes,this.parameters.options,e)}static fromJSON(e,t){let i=[];for(let s=0,a=e.shapes.length;s<a;s++){let l=t[e.shapes[s]];i.push(l)}let r=e.options.extrudePath;return r!==void 0&&(e.options.extrudePath=new Ea[r.type]().fromJSON(r)),new n(i,e.options)}},Up={generateTopUV:function(n,e,t,i,r){let s=e[3*t],a=e[3*t+1],l=e[3*i],c=e[3*i+1],o=e[3*r],h=e[3*r+1];return[new ue(s,a),new ue(l,c),new ue(o,h)]},generateSideWallUV:function(n,e,t,i,r,s){let a=e[3*t],l=e[3*t+1],c=e[3*t+2],o=e[3*i],h=e[3*i+1],d=e[3*i+2],u=e[3*r],p=e[3*r+1],f=e[3*r+2],v=e[3*s],m=e[3*s+1],g=e[3*s+2];return Math.abs(l-h)<Math.abs(a-o)?[new ue(a,1-c),new ue(o,1-d),new ue(u,1-f),new ue(v,1-g)]:[new ue(l,1-c),new ue(h,1-d),new ue(p,1-f),new ue(m,1-g)]}},xr=class n extends pi{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2;super([-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},Ra=class n extends Ye{constructor(e=[new ue(0,-.5),new ue(.5,0),new ue(0,.5)],t=12,i=0,r=2*Math.PI){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:i,phiLength:r},t=Math.floor(t),r=He(r,0,2*Math.PI);let s=[],a=[],l=[],c=[],o=[],h=1/t,d=new D,u=new ue,p=new D,f=new D,v=new D,m=0,g=0;for(let x=0;x<=e.length-1;x++)switch(x){case 0:m=e[x+1].x-e[x].x,g=e[x+1].y-e[x].y,p.x=1*g,p.y=-m,p.z=0*g,v.copy(p),p.normalize(),c.push(p.x,p.y,p.z);break;case e.length-1:c.push(v.x,v.y,v.z);break;default:m=e[x+1].x-e[x].x,g=e[x+1].y-e[x].y,p.x=1*g,p.y=-m,p.z=0*g,f.copy(p),p.x+=v.x,p.y+=v.y,p.z+=v.z,p.normalize(),c.push(p.x,p.y,p.z),v.copy(f)}for(let x=0;x<=t;x++){let y=i+x*h*r,M=Math.sin(y),A=Math.cos(y);for(let S=0;S<=e.length-1;S++){d.x=e[S].x*M,d.y=e[S].y,d.z=e[S].x*A,a.push(d.x,d.y,d.z),u.x=x/t,u.y=S/(e.length-1),l.push(u.x,u.y);let R=c[3*S+0]*M,L=c[3*S+1],I=c[3*S+0]*A;o.push(R,L,I)}}for(let x=0;x<t;x++)for(let y=0;y<e.length-1;y++){let M=y+x*e.length,A=M,S=M+e.length,R=M+e.length+1,L=M+1;s.push(A,S,L),s.push(R,L,S)}this.setIndex(s),this.setAttribute("position",new Te(a,3)),this.setAttribute("uv",new Te(l,2)),this.setAttribute("normal",new Te(o,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.points,e.segments,e.phiStart,e.phiLength)}},Pa=class n extends pi{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},ut=class n extends Ye{constructor(e=1,t=1,i=1,r=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:r};let s=e/2,a=t/2,l=Math.floor(i),c=Math.floor(r),o=l+1,h=c+1,d=e/l,u=t/c,p=[],f=[],v=[],m=[];for(let g=0;g<h;g++){let x=g*u-a;for(let y=0;y<o;y++){let M=y*d-s;f.push(M,-x,0),v.push(0,0,1),m.push(y/l),m.push(1-g/c)}}for(let g=0;g<c;g++)for(let x=0;x<l;x++){let y=x+o*g,M=x+o*(g+1),A=x+1+o*(g+1),S=x+1+o*g;p.push(y,M,S),p.push(M,A,S)}this.setIndex(p),this.setAttribute("position",new Te(f,3)),this.setAttribute("normal",new Te(v,3)),this.setAttribute("uv",new Te(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.widthSegments,e.heightSegments)}},Ia=class n extends Ye{constructor(e=.5,t=1,i=32,r=1,s=0,a=2*Math.PI){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:i,phiSegments:r,thetaStart:s,thetaLength:a},i=Math.max(3,i);let l=[],c=[],o=[],h=[],d=e,u=(t-e)/(r=Math.max(1,r)),p=new D,f=new ue;for(let v=0;v<=r;v++){for(let m=0;m<=i;m++){let g=s+m/i*a;p.x=d*Math.cos(g),p.y=d*Math.sin(g),c.push(p.x,p.y,p.z),o.push(0,0,1),f.x=(p.x/t+1)/2,f.y=(p.y/t+1)/2,h.push(f.x,f.y)}d+=u}for(let v=0;v<r;v++){let m=v*(i+1);for(let g=0;g<i;g++){let x=g+m,y=x,M=x+i+1,A=x+i+2,S=x+1;l.push(y,M,S),l.push(M,A,S)}}this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(o,3)),this.setAttribute("uv",new Te(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},La=class n extends Ye{constructor(e=new us([new ue(0,.5),new ue(-.5,-.5),new ue(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let i=[],r=[],s=[],a=[],l=0,c=0;if(Array.isArray(e)===!1)o(e);else for(let h=0;h<e.length;h++)o(e[h]),this.addGroup(l,c,h),l+=c,c=0;function o(h){let d=r.length/3,u=h.extractPoints(t),p=u.shape,f=u.holes;Mn.isClockWise(p)===!1&&(p=p.reverse());for(let m=0,g=f.length;m<g;m++){let x=f[m];Mn.isClockWise(x)===!0&&(f[m]=x.reverse())}let v=Mn.triangulateShape(p,f);for(let m=0,g=f.length;m<g;m++){let x=f[m];p=p.concat(x)}for(let m=0,g=p.length;m<g;m++){let x=p[m];r.push(x.x,x.y,0),s.push(0,0,1),a.push(x.x,x.y)}for(let m=0,g=v.length;m<g;m++){let x=v[m],y=x[0]+d,M=x[1]+d,A=x[2]+d;i.push(y,M,A),c+=3}}this.setIndex(i),this.setAttribute("position",new Te(r,3)),this.setAttribute("normal",new Te(s,3)),this.setAttribute("uv",new Te(a,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,i){if(i.shapes=[],Array.isArray(t))for(let r=0,s=t.length;r<s;r++){let a=t[r];i.shapes.push(a.uuid)}else i.shapes.push(t.uuid);return i})(this.parameters.shapes,e)}static fromJSON(e,t){let i=[];for(let r=0,s=e.shapes.length;r<s;r++){let a=t[e.shapes[r]];i.push(a)}return new n(i,e.curveSegments)}},fi=class n extends Ye{constructor(e=1,t=32,i=16,r=0,s=2*Math.PI,a=0,l=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:r,phiLength:s,thetaStart:a,thetaLength:l},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let c=Math.min(a+l,Math.PI),o=0,h=[],d=new D,u=new D,p=[],f=[],v=[],m=[];for(let g=0;g<=i;g++){let x=[],y=g/i,M=0;g===0&&a===0?M=.5/t:g===i&&c===Math.PI&&(M=-.5/t);for(let A=0;A<=t;A++){let S=A/t;d.x=-e*Math.cos(r+S*s)*Math.sin(a+y*l),d.y=e*Math.cos(a+y*l),d.z=e*Math.sin(r+S*s)*Math.sin(a+y*l),f.push(d.x,d.y,d.z),u.copy(d).normalize(),v.push(u.x,u.y,u.z),m.push(S+M,1-y),x.push(o++)}h.push(x)}for(let g=0;g<i;g++)for(let x=0;x<t;x++){let y=h[g][x+1],M=h[g][x],A=h[g+1][x],S=h[g+1][x+1];(g!==0||a>0)&&p.push(y,M,S),(g!==i-1||c<Math.PI)&&p.push(M,A,S)}this.setIndex(p),this.setAttribute("position",new Te(f,3)),this.setAttribute("normal",new Te(v,3)),this.setAttribute("uv",new Te(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}},Da=class n extends pi{constructor(e=1,t=0){super([1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],[2,1,0,0,3,2,1,3,0,2,3,1],e,t),this.type="TetrahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},Ua=class n extends Ye{constructor(e=1,t=.4,i=12,r=48,s=2*Math.PI){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:r,arc:s},i=Math.floor(i),r=Math.floor(r);let a=[],l=[],c=[],o=[],h=new D,d=new D,u=new D;for(let p=0;p<=i;p++)for(let f=0;f<=r;f++){let v=f/r*s,m=p/i*Math.PI*2;d.x=(e+t*Math.cos(m))*Math.cos(v),d.y=(e+t*Math.cos(m))*Math.sin(v),d.z=t*Math.sin(m),l.push(d.x,d.y,d.z),h.x=e*Math.cos(v),h.y=e*Math.sin(v),u.subVectors(d,h).normalize(),c.push(u.x,u.y,u.z),o.push(f/r),o.push(p/i)}for(let p=1;p<=i;p++)for(let f=1;f<=r;f++){let v=(r+1)*p+f-1,m=(r+1)*(p-1)+f-1,g=(r+1)*(p-1)+f,x=(r+1)*p+f;a.push(v,m,x),a.push(m,g,x)}this.setIndex(a),this.setAttribute("position",new Te(l,3)),this.setAttribute("normal",new Te(c,3)),this.setAttribute("uv",new Te(o,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}},Na=class n extends Ye{constructor(e=1,t=.4,i=64,r=8,s=2,a=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:e,tube:t,tubularSegments:i,radialSegments:r,p:s,q:a},i=Math.floor(i),r=Math.floor(r);let l=[],c=[],o=[],h=[],d=new D,u=new D,p=new D,f=new D,v=new D,m=new D,g=new D;for(let y=0;y<=i;++y){let M=y/i*s*Math.PI*2;x(M,s,a,e,p),x(M+.01,s,a,e,f),m.subVectors(f,p),g.addVectors(f,p),v.crossVectors(m,g),g.crossVectors(v,m),v.normalize(),g.normalize();for(let A=0;A<=r;++A){let S=A/r*Math.PI*2,R=-t*Math.cos(S),L=t*Math.sin(S);d.x=p.x+(R*g.x+L*v.x),d.y=p.y+(R*g.y+L*v.y),d.z=p.z+(R*g.z+L*v.z),c.push(d.x,d.y,d.z),u.subVectors(d,p).normalize(),o.push(u.x,u.y,u.z),h.push(y/i),h.push(A/r)}}for(let y=1;y<=i;y++)for(let M=1;M<=r;M++){let A=(r+1)*(y-1)+(M-1),S=(r+1)*y+(M-1),R=(r+1)*y+M,L=(r+1)*(y-1)+M;l.push(A,S,L),l.push(S,R,L)}function x(y,M,A,S,R){let L=Math.cos(y),I=Math.sin(y),H=A/M*y,J=Math.cos(H);R.x=S*(2+J)*.5*L,R.y=S*(2+J)*I*.5,R.z=S*Math.sin(H)*.5}this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(o,3)),this.setAttribute("uv",new Te(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.tubularSegments,e.radialSegments,e.p,e.q)}},Fa=class n extends Ye{constructor(e=new ls(new D(-1,-1,0),new D(-1,1,0),new D(1,1,0)),t=64,i=1,r=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:e,tubularSegments:t,radius:i,radialSegments:r,closed:s};let a=e.computeFrenetFrames(t,s);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let l=new D,c=new D,o=new ue,h=new D,d=[],u=[],p=[],f=[];function v(m){h=e.getPointAt(m/t,h);let g=a.normals[m],x=a.binormals[m];for(let y=0;y<=r;y++){let M=y/r*Math.PI*2,A=Math.sin(M),S=-Math.cos(M);c.x=S*g.x+A*x.x,c.y=S*g.y+A*x.y,c.z=S*g.z+A*x.z,c.normalize(),u.push(c.x,c.y,c.z),l.x=h.x+i*c.x,l.y=h.y+i*c.y,l.z=h.z+i*c.z,d.push(l.x,l.y,l.z)}}(function(){for(let m=0;m<t;m++)v(m);v(s===!1?t:0),(function(){for(let m=0;m<=t;m++)for(let g=0;g<=r;g++)o.x=m/t,o.y=g/r,p.push(o.x,o.y)})(),(function(){for(let m=1;m<=t;m++)for(let g=1;g<=r;g++){let x=(r+1)*(m-1)+(g-1),y=(r+1)*m+(g-1),M=(r+1)*m+g,A=(r+1)*(m-1)+g;f.push(x,y,A),f.push(y,M,A)}})()})(),this.setIndex(f),this.setAttribute("position",new Te(d,3)),this.setAttribute("normal",new Te(u,3)),this.setAttribute("uv",new Te(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(e){return new n(new Ea[e.path.type]().fromJSON(e.path),e.tubularSegments,e.radius,e.radialSegments,e.closed)}},Oa=class extends Ye{constructor(e=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:e},e!==null){let t=[],i=new Set,r=new D,s=new D;if(e.index!==null){let a=e.attributes.position,l=e.index,c=e.groups;c.length===0&&(c=[{start:0,count:l.count,materialIndex:0}]);for(let o=0,h=c.length;o<h;++o){let d=c[o],u=d.start;for(let p=u,f=u+d.count;p<f;p+=3)for(let v=0;v<3;v++){let m=l.getX(p+v),g=l.getX(p+(v+1)%3);r.fromBufferAttribute(a,m),s.fromBufferAttribute(a,g),Rh(r,s,i)===!0&&(t.push(r.x,r.y,r.z),t.push(s.x,s.y,s.z))}}}else{let a=e.attributes.position;for(let l=0,c=a.count/3;l<c;l++)for(let o=0;o<3;o++){let h=3*l+o,d=3*l+(o+1)%3;r.fromBufferAttribute(a,h),s.fromBufferAttribute(a,d),Rh(r,s,i)===!0&&(t.push(r.x,r.y,r.z),t.push(s.x,s.y,s.z))}}this.setAttribute("position",new Te(t,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};function Rh(n,e,t){let i=`${n.x},${n.y},${n.z}-${e.x},${e.y},${e.z}`,r=`${e.x},${e.y},${e.z}-${n.x},${n.y},${n.z}`;return t.has(i)!==!0&&t.has(r)!==!0&&(t.add(i),t.add(r),!0)}var e1=Object.freeze({__proto__:null,BoxGeometry:Xn,CapsuleGeometry:ya,CircleGeometry:pr,ConeGeometry:Ma,CylinderGeometry:Ii,DodecahedronGeometry:fr,EdgesGeometry:ba,ExtrudeGeometry:Ca,IcosahedronGeometry:xr,LatheGeometry:Ra,OctahedronGeometry:Pa,PlaneGeometry:ut,PolyhedronGeometry:pi,RingGeometry:Ia,ShapeGeometry:La,SphereGeometry:fi,TetrahedronGeometry:Da,TorusGeometry:Ua,TorusKnotGeometry:Na,TubeGeometry:Fa,WireframeGeometry:Oa});var qn=class extends wn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ce(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ce(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new ue(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ut,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var kt=class extends wn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Ce(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ce(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new ue(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ut,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Ba=class extends wn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},ka=class extends wn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function oa(n,e){return n&&n.constructor!==e?typeof e.BYTES_PER_ELEMENT=="number"?new e(n):Array.prototype.slice.call(n):n}function Np(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}var Di=class{constructor(e,t,i,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r!==void 0?r:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,r=t[i],s=t[i-1];n:{e:{let a;t:{i:if(!(e<r)){for(let l=i+2;;){if(r===void 0){if(e<s)break i;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===l)break;if(s=r,r=t[++i],e<r)break e}a=t.length;break t}if(!(e>=s)){let l=t[1];e<l&&(i=2,s=l);for(let c=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===c)break;if(r=s,s=t[--i-1],e>=s)break e}a=i,i=0;break t}break n}for(;i<a;){let l=i+a>>>1;e<t[l]?a=l:i=l+1}if(r=t[i],s=t[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,r)}return this.interpolate_(i,s,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,r=this.valueSize,s=e*r;for(let a=0;a!==r;++a)t[a]=i[s+a];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},za=class extends Di{constructor(e,t,i,r){super(e,t,i,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:vl,endingEnd:vl}}intervalChanged_(e,t,i){let r=this.parameterPositions,s=e-2,a=e+1,l=r[s],c=r[a];if(l===void 0)switch(this.getSettings_().endingStart){case xl:s=e,l=2*t-i;break;case _l:s=r.length-2,l=t+r[s]-r[s+1];break;default:s=e,l=i}if(c===void 0)switch(this.getSettings_().endingEnd){case xl:a=e,c=2*i-t;break;case _l:a=1,c=i+r[1]-r[0];break;default:a=e-1,c=t}let o=.5*(i-t),h=this.valueSize;this._weightPrev=o/(t-l),this._weightNext=o/(c-i),this._offsetPrev=s*h,this._offsetNext=a*h}interpolate_(e,t,i,r){let s=this.resultBuffer,a=this.sampleValues,l=this.valueSize,c=e*l,o=c-l,h=this._offsetPrev,d=this._offsetNext,u=this._weightPrev,p=this._weightNext,f=(i-t)/(r-t),v=f*f,m=v*f,g=-u*m+2*u*v-u*f,x=(1+u)*m+(-1.5-2*u)*v+(-.5+u)*f+1,y=(-1-p)*m+(1.5+p)*v+.5*f,M=p*m-p*v;for(let A=0;A!==l;++A)s[A]=g*a[h+A]+x*a[o+A]+y*a[c+A]+M*a[d+A];return s}},Ga=class extends Di{constructor(e,t,i,r){super(e,t,i,r)}interpolate_(e,t,i,r){let s=this.resultBuffer,a=this.sampleValues,l=this.valueSize,c=e*l,o=c-l,h=(i-t)/(r-t),d=1-h;for(let u=0;u!==l;++u)s[u]=a[o+u]*d+a[c+u]*h;return s}},Va=class extends Di{constructor(e,t,i,r){super(e,t,i,r)}interpolate_(e){return this.copySampleValue_(e-1)}},Zt=class{constructor(e,t,i,r){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=oa(t,this.TimeBufferType),this.values=oa(i,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:oa(e.times,Array),values:oa(e.values,Array)};let r=e.getInterpolation();r!==e.DefaultInterpolation&&(i.interpolation=r)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new Va(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Ga(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new za(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case qr:t=this.InterpolantFactoryMethodDiscrete;break;case da:t=this.InterpolantFactoryMethodLinear;break;case la:t=this.InterpolantFactoryMethodSmooth}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0){if(e===this.DefaultInterpolation)throw new Error(i);this.setInterpolation(this.DefaultInterpolation)}return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return qr;case this.InterpolantFactoryMethodLinear:return da;case this.InterpolantFactoryMethodSmooth:return la}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,r=t.length;i!==r;++i)t[i]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,r=t.length;i!==r;++i)t[i]*=e}return this}trim(e,t){let i=this.times,r=i.length,s=0,a=r-1;for(;s!==r&&i[s]<e;)++s;for(;a!==-1&&i[a]>t;)--a;if(++a,s!==0||a!==r){s>=a&&(a=Math.max(a,1),s=a-1);let l=this.getValueSize();this.times=i.slice(s,a),this.values=this.values.slice(s*l,a*l)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,r=this.values,s=i.length;s===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let l=0;l!==s;l++){let c=i[l];if(typeof c=="number"&&isNaN(c)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,l,c),e=!1;break}if(a!==null&&a>c){console.error("THREE.KeyframeTrack: Out of order keys.",this,l,c,a),e=!1;break}a=c}if(r!==void 0&&Np(r))for(let l=0,c=r.length;l!==c;++l){let o=r[l];if(isNaN(o)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,l,o),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),r=this.getInterpolation()===la,s=e.length-1,a=1;for(let l=1;l<s;++l){let c=!1,o=e[l];if(o!==e[l+1]&&(l!==1||o!==e[0]))if(r)c=!0;else{let h=l*i,d=h-i,u=h+i;for(let p=0;p!==i;++p){let f=t[h+p];if(f!==t[d+p]||f!==t[u+p]){c=!0;break}}}if(c){if(l!==a){e[a]=e[l];let h=l*i,d=a*i;for(let u=0;u!==i;++u)t[d+u]=t[h+u]}++a}}if(s>0){e[a]=e[s];for(let l=s*i,c=a*i,o=0;o!==i;++o)t[c+o]=t[l+o];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=new this.constructor(this.name,e,t);return i.createInterpolant=this.createInterpolant,i}};Zt.prototype.ValueTypeName="",Zt.prototype.TimeBufferType=Float32Array,Zt.prototype.ValueBufferType=Float32Array,Zt.prototype.DefaultInterpolation=da;var li=class extends Zt{constructor(e,t,i){super(e,t,i)}};li.prototype.ValueTypeName="bool",li.prototype.ValueBufferType=Array,li.prototype.DefaultInterpolation=qr,li.prototype.InterpolantFactoryMethodLinear=void 0,li.prototype.InterpolantFactoryMethodSmooth=void 0;var Ha=class extends Zt{constructor(e,t,i,r){super(e,t,i,r)}};Ha.prototype.ValueTypeName="color";var Wa=class extends Zt{constructor(e,t,i,r){super(e,t,i,r)}};Wa.prototype.ValueTypeName="number";var ja=class extends Di{constructor(e,t,i,r){super(e,t,i,r)}interpolate_(e,t,i,r){let s=this.resultBuffer,a=this.sampleValues,l=this.valueSize,c=(i-t)/(r-t),o=e*l;for(let h=o+l;o!==h;o+=4)Dt.slerpFlat(s,0,a,o-l,a,o,c);return s}},ms=class extends Zt{constructor(e,t,i,r){super(e,t,i,r)}InterpolantFactoryMethodLinear(e){return new ja(this.times,this.values,this.getValueSize(),e)}};ms.prototype.ValueTypeName="quaternion",ms.prototype.InterpolantFactoryMethodSmooth=void 0;var ci=class extends Zt{constructor(e,t,i){super(e,t,i)}};ci.prototype.ValueTypeName="string",ci.prototype.ValueBufferType=Array,ci.prototype.DefaultInterpolation=qr,ci.prototype.InterpolantFactoryMethodLinear=void 0,ci.prototype.InterpolantFactoryMethodSmooth=void 0;var Xa=class extends Zt{constructor(e,t,i,r){super(e,t,i,r)}};Xa.prototype.ValueTypeName="vector";var qa=class{constructor(e,t,i){let r=this,s,a=!1,l=0,c=0,o=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this.abortController=new AbortController,this.itemStart=function(h){c++,a===!1&&r.onStart!==void 0&&r.onStart(h,l,c),a=!0},this.itemEnd=function(h){l++,r.onProgress!==void 0&&r.onProgress(h,l,c),l===c&&(a=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(h){r.onError!==void 0&&r.onError(h)},this.resolveURL=function(h){return s?s(h):h},this.setURLModifier=function(h){return s=h,this},this.addHandler=function(h,d){return o.push(h,d),this},this.removeHandler=function(h){let d=o.indexOf(h);return d!==-1&&o.splice(d,2),this},this.getHandler=function(h){for(let d=0,u=o.length;d<u;d+=2){let p=o[d],f=o[d+1];if(p.global&&(p.lastIndex=0),p.test(h))return f}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},Nu=new qa,Ya=class{constructor(e){this.manager=e!==void 0?e:Nu,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let i=this;return new Promise(function(r,s){i.load(e,r,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};Ya.DEFAULT_MATERIAL_NAME="__DEFAULT";var _r=class extends St{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Ce(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},Yn=class extends _r{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(St.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ce(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},fl=new Ne,Ph=new D,Ih=new D,Za=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ue(512,512),this.mapType=Cn,this.map=null,this.mapPass=null,this.matrix=new Ne,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new ui,this._frameExtents=new ue(1,1),this._viewportCount=1,this._viewports=[new Ke(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,i=this.matrix;Ph.setFromMatrixPosition(e.matrixWorld),t.position.copy(Ph),Ih.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Ih),t.updateMatrixWorld(),fl.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(fl,t.coordinateSystem,t.reversedDepth),t.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(fl)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),this.mapSize.x===512&&this.mapSize.y===512||(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var Lh=new Ne,Hr=new D,ml=new D,El=class extends Za{constructor(){super(new At(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new ue(4,2),this._viewportCount=6,this._viewports=[new Ke(2,1,1,1),new Ke(0,1,1,1),new Ke(3,1,1,1),new Ke(1,1,1,1),new Ke(3,0,1,1),new Ke(1,0,1,1)],this._cubeDirections=[new D(1,0,0),new D(-1,0,0),new D(0,0,1),new D(0,0,-1),new D(0,1,0),new D(0,-1,0)],this._cubeUps=[new D(0,1,0),new D(0,1,0),new D(0,1,0),new D(0,1,0),new D(0,0,1),new D(0,0,-1)]}updateMatrices(e,t=0){let i=this.camera,r=this.matrix,s=e.distance||i.far;s!==i.far&&(i.far=s,i.updateProjectionMatrix()),Hr.setFromMatrixPosition(e.matrixWorld),i.position.copy(Hr),ml.copy(i.position),ml.add(this._cubeDirections[t]),i.up.copy(this._cubeUps[t]),i.lookAt(ml),i.updateMatrixWorld(),r.makeTranslation(-Hr.x,-Hr.y,-Hr.z),Lh.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Lh,i.coordinateSystem,i.reversedDepth)}},Ui=class extends _r{constructor(e,t,i=0,r=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=r,this.shadow=new El}get power(){return 4*this.intensity*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}},gs=class extends ur{constructor(e=-1,t=1,i=1,r=-1,s=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=r,this.near=s,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,r,s,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=r,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,r=(this.top+this.bottom)/2,s=i-e,a=i+e,l=r+t,c=r-t;if(this.view!==null&&this.view.enabled){let o=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=o*this.view.offsetX,a=s+o*this.view.width,l-=h*this.view.offsetY,c=l-h*this.view.height}this.projectionMatrix.makeOrthographic(s,a,l,c,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Al=class extends Za{constructor(){super(new gs(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},$t=class extends _r{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(St.DEFAULT_UP),this.updateMatrix(),this.target=new St,this.shadow=new Al}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var t1=new Ne,n1=new Ne,i1=new Ne;var Ja=class extends At{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var r1=new D,s1=new Dt,a1=new D,o1=new D,l1=new D;var c1=new D,h1=new Dt,u1=new D,d1=new D;var yc="\\[\\]\\.:\\/",Fp=new RegExp("["+yc+"]","g"),gl="[^"+yc+"]",Op="[^"+yc.replace("\\.","")+"]",Bp=new RegExp("^"+/((?:WC+[\/:])*)/.source.replace("WC",gl)+/(WCOD+)?/.source.replace("WCOD",Op)+/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",gl)+/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",gl)+"$"),kp=["material","materials","bones","map"],nt=class n{constructor(e,t,i){this.path=t,this.parsedPath=i||n.parseTrackName(t),this.node=n.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new n.Composite(e,t,i):new n(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Fp,"")}static parseTrackName(e){let t=Bp.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=i.nodeName&&i.nodeName.lastIndexOf(".");if(r!==void 0&&r!==-1){let s=i.nodeName.substring(r+1);kp.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,r),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(s){for(let a=0;a<s.length;a++){let l=s[a];if(l.name===t||l.uuid===t)return l;let c=i(l.children);if(c)return c}return null},r=i(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let r=0,s=i.length;r!==s;++r)e[t++]=i[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let r=0,s=i.length;r!==s;++r)i[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let r=0,s=i.length;r!==s;++r)i[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let r=0,s=i.length;r!==s;++r)i[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,r=t.propertyName,s=t.propertyIndex;if(e||(e=n.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e)return void console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");if(i){let o=t.objectIndex;switch(i){case"materials":if(!e.material)return void console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.materials)return void console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);e=e.material.materials;break;case"bones":if(!e.skeleton)return void console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===o){o=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material)return void console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.map)return void console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);e=e.material.map;break;default:if(e[i]===void 0)return void console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);e=e[i]}if(o!==void 0){if(e[o]===void 0)return void console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);e=e[o]}}let a=e[r];if(a===void 0){let o=t.nodeName;return void console.error("THREE.PropertyBinding: Trying to update property for track: "+o+"."+r+" but it wasn't found.",e)}let l=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?l=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(l=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(s!==void 0){if(r==="morphTargetInfluences"){if(!e.geometry)return void console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);if(!e.geometry.morphAttributes)return void console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}c=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=s}else a.fromArray!==void 0&&a.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(c=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=r;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][l]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};nt.Composite=class{constructor(n,e,t){let i=t||nt.parseTrackName(e);this._targetGroup=n,this._bindings=n.subscribe_(e,i)}getValue(n,e){this.bind();let t=this._targetGroup.nCachedObjects_,i=this._bindings[t];i!==void 0&&i.getValue(n,e)}setValue(n,e){let t=this._bindings;for(let i=this._targetGroup.nCachedObjects_,r=t.length;i!==r;++i)t[i].setValue(n,e)}bind(){let n=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=n.length;e!==t;++e)n[e].bind()}unbind(){let n=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=n.length;e!==t;++e)n[e].unbind()}},nt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},nt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},nt.prototype.GetterByBindingType=[nt.prototype._getValue_direct,nt.prototype._getValue_array,nt.prototype._getValue_arrayElement,nt.prototype._getValue_toArray],nt.prototype.SetterByBindingTypeAndVersioning=[[nt.prototype._setValue_direct,nt.prototype._setValue_direct_setNeedsUpdate,nt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[nt.prototype._setValue_array,nt.prototype._setValue_array_setNeedsUpdate,nt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[nt.prototype._setValue_arrayElement,nt.prototype._setValue_arrayElement_setNeedsUpdate,nt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[nt.prototype._setValue_fromArray,nt.prototype._setValue_fromArray_setNeedsUpdate,nt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var p1=new Float32Array(1);var Dh=new Ne,vs=class{constructor(e,t,i=0,r=1/0){this.ray=new hi(e,t),this.near=i,this.far=r,this.camera=null,this.layers=new hr,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Dh.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Dh),this}intersectObject(e,t=!0,i=[]){return Cl(e,this,i,t),i.sort(Uh),i}intersectObjects(e,t=!0,i=[]){for(let r=0,s=e.length;r<s;r++)Cl(e[r],this,i,t);return i.sort(Uh),i}};function Uh(n,e){return n.distance-e.distance}function Cl(n,e,t,i){let r=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(r=!1),r===!0&&i===!0){let s=n.children;for(let a=0,l=s.length;a<l;a++)Cl(s[a],e,t,!0)}}var f1=new ue;var m1=new D,g1=new D,v1=new D,x1=new D,_1=new D,y1=new D,M1=new D;var b1=new D;var S1=new D,T1=new Ne,w1=new Ne;var E1=new D,A1=new Ce,C1=new Ce;var R1=new D,P1=new D,I1=new D;var L1=new D,D1=new ur;var U1=new rn;var N1=new D;function Mc(n,e,t,i){let r=(function(s){switch(s){case Cn:case Ul:return{byteLength:1,components:1};case br:case Nl:case Sr:return{byteLength:2,components:1};case lo:case co:return{byteLength:2,components:4};case ki:case oo:case Rn:return{byteLength:4,components:1};case Fl:case Ol:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${s}.`)})(i);switch(t){case 1021:return n*e;case Bl:case ho:return n*e/r.components*r.byteLength;case 1030:case 1031:return n*e*2/r.components*r.byteLength;case 1022:return n*e*3/r.components*r.byteLength;case fn:case 1033:return n*e*4/r.components*r.byteLength;case 33776:case 33777:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case 33778:case 33779:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case 35841:case 35843:return Math.max(n,16)*Math.max(e,8)/4;case 35840:case 35842:return Math.max(n,8)*Math.max(e,8)/2;case 36196:case 37492:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case 37496:case 37808:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case 37809:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case 37810:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case 37811:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case 37812:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case 37813:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case 37814:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case 37815:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case 37816:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case 37817:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case 37818:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case 37819:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case 37820:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case 37821:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(n/4)*Math.ceil(e/4)*16;case 36283:case 36284:return Math.ceil(n/4)*Math.ceil(e/4)*8;case 36285:case 36286:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}})),typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function sd(){let n=null,e=!1,t=null,i=null;function r(s,a){t(s,a),i=n.requestAnimationFrame(r)}return{start:function(){e!==!0&&t!==null&&(i=n.requestAnimationFrame(r),e=!0)},stop:function(){n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){n=s}}}function Vp(n){let e=new WeakMap;return{get:function(t){return t.isInterleavedBufferAttribute&&(t=t.data),e.get(t)},remove:function(t){t.isInterleavedBufferAttribute&&(t=t.data);let i=e.get(t);i&&(n.deleteBuffer(i.buffer),e.delete(t))},update:function(t,i){if(t.isInterleavedBufferAttribute&&(t=t.data),t.isGLBufferAttribute){let s=e.get(t);return void((!s||s.version<t.version)&&e.set(t,{buffer:t.buffer,type:t.type,bytesPerElement:t.elementSize,version:t.version}))}let r=e.get(t);if(r===void 0)e.set(t,(function(s,a){let l=s.array,c=s.usage,o=l.byteLength,h=n.createBuffer(),d;if(n.bindBuffer(a,h),n.bufferData(a,l,c),s.onUploadCallback(),l instanceof Float32Array)d=n.FLOAT;else if(typeof Float16Array<"u"&&l instanceof Float16Array)d=n.HALF_FLOAT;else if(l instanceof Uint16Array)d=s.isFloat16BufferAttribute?n.HALF_FLOAT:n.UNSIGNED_SHORT;else if(l instanceof Int16Array)d=n.SHORT;else if(l instanceof Uint32Array)d=n.UNSIGNED_INT;else if(l instanceof Int32Array)d=n.INT;else if(l instanceof Int8Array)d=n.BYTE;else if(l instanceof Uint8Array)d=n.UNSIGNED_BYTE;else{if(!(l instanceof Uint8ClampedArray))throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);d=n.UNSIGNED_BYTE}return{buffer:h,type:d,bytesPerElement:l.BYTES_PER_ELEMENT,version:s.version,size:o}})(t,i));else if(r.version<t.version){if(r.size!==t.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");(function(s,a,l){let c=a.array,o=a.updateRanges;if(n.bindBuffer(l,s),o.length===0)n.bufferSubData(l,0,c);else{o.sort((d,u)=>d.start-u.start);let h=0;for(let d=1;d<o.length;d++){let u=o[h],p=o[d];p.start<=u.start+u.count+1?u.count=Math.max(u.count,p.start+p.count-u.start):(++h,o[h]=p)}o.length=h+1;for(let d=0,u=o.length;d<u;d++){let p=o[d];n.bufferSubData(l,p.start*c.BYTES_PER_ELEMENT,c,p.start,p.count)}a.clearUpdateRanges()}a.onUploadCallback()})(r.buffer,t,i),r.version=t.version}}}}var ke={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,cube_uv_reflection_fragment:`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:"gl_FragColor = linearToOutputTexel( gl_FragColor );",colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distanceRGBA_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distanceRGBA_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},ve={common:{diffuse:{value:new Ce(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Oe},alphaMap:{value:null},alphaMapTransform:{value:new Oe},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Oe}},envmap:{envMap:{value:null},envMapRotation:{value:new Oe},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Oe}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Oe}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Oe},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Oe},normalScale:{value:new ue(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Oe},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Oe}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Oe}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Oe}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ce(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Ce(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Oe},alphaTest:{value:0},uvTransform:{value:new Oe}},sprite:{diffuse:{value:new Ce(16777215)},opacity:{value:1},center:{value:new ue(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Oe},alphaMap:{value:null},alphaMapTransform:{value:new Oe},alphaTest:{value:0}}},Pn={basic:{uniforms:Ft([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.fog]),vertexShader:ke.meshbasic_vert,fragmentShader:ke.meshbasic_frag},lambert:{uniforms:Ft([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)}}]),vertexShader:ke.meshlambert_vert,fragmentShader:ke.meshlambert_frag},phong:{uniforms:Ft([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)},specular:{value:new Ce(1118481)},shininess:{value:30}}]),vertexShader:ke.meshphong_vert,fragmentShader:ke.meshphong_frag},standard:{uniforms:Ft([ve.common,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.roughnessmap,ve.metalnessmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:ke.meshphysical_vert,fragmentShader:ke.meshphysical_frag},toon:{uniforms:Ft([ve.common,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.gradientmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)}}]),vertexShader:ke.meshtoon_vert,fragmentShader:ke.meshtoon_frag},matcap:{uniforms:Ft([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,{matcap:{value:null}}]),vertexShader:ke.meshmatcap_vert,fragmentShader:ke.meshmatcap_frag},points:{uniforms:Ft([ve.points,ve.fog]),vertexShader:ke.points_vert,fragmentShader:ke.points_frag},dashed:{uniforms:Ft([ve.common,ve.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:ke.linedashed_vert,fragmentShader:ke.linedashed_frag},depth:{uniforms:Ft([ve.common,ve.displacementmap]),vertexShader:ke.depth_vert,fragmentShader:ke.depth_frag},normal:{uniforms:Ft([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,{opacity:{value:1}}]),vertexShader:ke.meshnormal_vert,fragmentShader:ke.meshnormal_frag},sprite:{uniforms:Ft([ve.sprite,ve.fog]),vertexShader:ke.sprite_vert,fragmentShader:ke.sprite_frag},background:{uniforms:{uvTransform:{value:new Oe},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:ke.background_vert,fragmentShader:ke.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Oe}},vertexShader:ke.backgroundCube_vert,fragmentShader:ke.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:ke.cube_vert,fragmentShader:ke.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:ke.equirect_vert,fragmentShader:ke.equirect_frag},distanceRGBA:{uniforms:Ft([ve.common,ve.displacementmap,{referencePosition:{value:new D},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:ke.distanceRGBA_vert,fragmentShader:ke.distanceRGBA_frag},shadow:{uniforms:Ft([ve.lights,ve.fog,{color:{value:new Ce(0)},opacity:{value:1}}]),vertexShader:ke.shadow_vert,fragmentShader:ke.shadow_frag}};Pn.physical={uniforms:Ft([Pn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Oe},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Oe},clearcoatNormalScale:{value:new ue(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Oe},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Oe},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Oe},sheen:{value:0},sheenColor:{value:new Ce(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Oe},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Oe},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Oe},transmissionSamplerSize:{value:new ue},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Oe},attenuationDistance:{value:0},attenuationColor:{value:new Ce(0)},specularColor:{value:new Ce(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Oe},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Oe},anisotropyVector:{value:new ue},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Oe}}]),vertexShader:ke.meshphysical_vert,fragmentShader:ke.meshphysical_frag};var go={r:0,b:0,g:0},Vi=new Ut,Hp=new Ne;function Wp(n,e,t,i,r,s,a){let l=new Ce(0),c,o,h=s===!0?0:1,d=null,u=0,p=null;function f(m){let g=m.isScene===!0?m.background:null;return g&&g.isTexture&&(g=(m.backgroundBlurriness>0?t:e).get(g)),g}function v(m,g){m.getRGB(go,xc(n)),i.buffers.color.setClear(go.r,go.g,go.b,g,a)}return{getClearColor:function(){return l},setClearColor:function(m,g=1){l.set(m),h=g,v(l,h)},getClearAlpha:function(){return h},setClearAlpha:function(m){h=m,v(l,h)},render:function(m){let g=!1,x=f(m);x===null?v(l,h):x&&x.isColor&&(v(x,1),g=!0);let y=n.xr.getEnvironmentBlendMode();y==="additive"?i.buffers.color.setClear(0,0,0,1,a):y==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,a),(n.autoClear||g)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))},addToRenderList:function(m,g){let x=f(g);x&&(x.isCubeTexture||x.mapping===_s)?(o===void 0&&(o=new Je(new Xn(1,1,1),new Tt({name:"BackgroundCubeMaterial",uniforms:Gi(Pn.backgroundCube.uniforms),vertexShader:Pn.backgroundCube.vertexShader,fragmentShader:Pn.backgroundCube.fragmentShader,side:zt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),o.geometry.deleteAttribute("normal"),o.geometry.deleteAttribute("uv"),o.onBeforeRender=function(y,M,A){this.matrixWorld.copyPosition(A.matrixWorld)},Object.defineProperty(o.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(o)),Vi.copy(g.backgroundRotation),Vi.x*=-1,Vi.y*=-1,Vi.z*=-1,x.isCubeTexture&&x.isRenderTargetTexture===!1&&(Vi.y*=-1,Vi.z*=-1),o.material.uniforms.envMap.value=x,o.material.uniforms.flipEnvMap.value=x.isCubeTexture&&x.isRenderTargetTexture===!1?-1:1,o.material.uniforms.backgroundBlurriness.value=g.backgroundBlurriness,o.material.uniforms.backgroundIntensity.value=g.backgroundIntensity,o.material.uniforms.backgroundRotation.value.setFromMatrix4(Hp.makeRotationFromEuler(Vi)),o.material.toneMapped=Ze.getTransfer(x.colorSpace)!==$e,d===x&&u===x.version&&p===n.toneMapping||(o.material.needsUpdate=!0,d=x,u=x.version,p=n.toneMapping),o.layers.enableAll(),m.unshift(o,o.geometry,o.material,0,0,null)):x&&x.isTexture&&(c===void 0&&(c=new Je(new ut(2,2),new Tt({name:"BackgroundMaterial",uniforms:Gi(Pn.background.uniforms),vertexShader:Pn.background.vertexShader,fragmentShader:Pn.background.fragmentShader,side:Ni,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=x,c.material.uniforms.backgroundIntensity.value=g.backgroundIntensity,c.material.toneMapped=Ze.getTransfer(x.colorSpace)!==$e,x.matrixAutoUpdate===!0&&x.updateMatrix(),c.material.uniforms.uvTransform.value.copy(x.matrix),d===x&&u===x.version&&p===n.toneMapping||(c.material.needsUpdate=!0,d=x,u=x.version,p=n.toneMapping),c.layers.enableAll(),m.unshift(c,c.geometry,c.material,0,0,null))},dispose:function(){o!==void 0&&(o.geometry.dispose(),o.material.dispose(),o=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}}}function jp(n,e){let t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},r=o(null),s=r,a=!1;function l(g){return n.bindVertexArray(g)}function c(g){return n.deleteVertexArray(g)}function o(g){let x=[],y=[],M=[];for(let A=0;A<t;A++)x[A]=0,y[A]=0,M[A]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:x,enabledAttributes:y,attributeDivisors:M,object:g,attributes:{},index:null}}function h(){let g=s.newAttributes;for(let x=0,y=g.length;x<y;x++)g[x]=0}function d(g){u(g,0)}function u(g,x){let y=s.newAttributes,M=s.enabledAttributes,A=s.attributeDivisors;y[g]=1,M[g]===0&&(n.enableVertexAttribArray(g),M[g]=1),A[g]!==x&&(n.vertexAttribDivisor(g,x),A[g]=x)}function p(){let g=s.newAttributes,x=s.enabledAttributes;for(let y=0,M=x.length;y<M;y++)x[y]!==g[y]&&(n.disableVertexAttribArray(y),x[y]=0)}function f(g,x,y,M,A,S,R){R===!0?n.vertexAttribIPointer(g,x,y,A,S):n.vertexAttribPointer(g,x,y,M,A,S)}function v(){m(),a=!0,s!==r&&(s=r,l(s.object))}function m(){r.geometry=null,r.program=null,r.wireframe=!1}return{setup:function(g,x,y,M,A){let S=!1,R=(function(L,I,H){let J=H.wireframe===!0,G=i[L.id];G===void 0&&(G={},i[L.id]=G);let te=G[I.id];te===void 0&&(te={},G[I.id]=te);let O=te[J];return O===void 0&&(O=o(n.createVertexArray()),te[J]=O),O})(M,y,x);s!==R&&(s=R,l(s.object)),S=(function(L,I,H,J){let G=s.attributes,te=I.attributes,O=0,U=H.getAttributes();for(let B in U)if(U[B].location>=0){let Y=G[B],K=te[B];if(K===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(K=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(K=L.instanceColor)),Y===void 0||Y.attribute!==K||K&&Y.data!==K.data)return!0;O++}return s.attributesNum!==O||s.index!==J})(g,M,y,A),S&&(function(L,I,H,J){let G={},te=I.attributes,O=0,U=H.getAttributes();for(let B in U)if(U[B].location>=0){let Y=te[B];Y===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(Y=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(Y=L.instanceColor));let K={};K.attribute=Y,Y&&Y.data&&(K.data=Y.data),G[B]=K,O++}s.attributes=G,s.attributesNum=O,s.index=J})(g,M,y,A),A!==null&&e.update(A,n.ELEMENT_ARRAY_BUFFER),(S||a)&&(a=!1,(function(L,I,H,J){h();let G=J.attributes,te=H.getAttributes(),O=I.defaultAttributeValues;for(let U in te){let B=te[U];if(B.location>=0){let Y=G[U];if(Y===void 0&&(U==="instanceMatrix"&&L.instanceMatrix&&(Y=L.instanceMatrix),U==="instanceColor"&&L.instanceColor&&(Y=L.instanceColor)),Y!==void 0){let K=Y.normalized,ne=Y.itemSize,oe=e.get(Y);if(oe===void 0)continue;let ce=oe.buffer,q=oe.type,W=oe.bytesPerElement,Z=q===n.INT||q===n.UNSIGNED_INT||Y.gpuType===oo;if(Y.isInterleavedBufferAttribute){let $=Y.data,ae=$.stride,pe=Y.offset;if($.isInstancedInterleavedBuffer){for(let w=0;w<B.locationSize;w++)u(B.location+w,$.meshPerAttribute);L.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=$.meshPerAttribute*$.count)}else for(let w=0;w<B.locationSize;w++)d(B.location+w);n.bindBuffer(n.ARRAY_BUFFER,ce);for(let w=0;w<B.locationSize;w++)f(B.location+w,ne/B.locationSize,q,K,ae*W,(pe+ne/B.locationSize*w)*W,Z)}else{if(Y.isInstancedBufferAttribute){for(let $=0;$<B.locationSize;$++)u(B.location+$,Y.meshPerAttribute);L.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=Y.meshPerAttribute*Y.count)}else for(let $=0;$<B.locationSize;$++)d(B.location+$);n.bindBuffer(n.ARRAY_BUFFER,ce);for(let $=0;$<B.locationSize;$++)f(B.location+$,ne/B.locationSize,q,K,ne*W,ne/B.locationSize*$*W,Z)}}else if(O!==void 0){let K=O[U];if(K!==void 0)switch(K.length){case 2:n.vertexAttrib2fv(B.location,K);break;case 3:n.vertexAttrib3fv(B.location,K);break;case 4:n.vertexAttrib4fv(B.location,K);break;default:n.vertexAttrib1fv(B.location,K)}}}}p()})(g,x,y,M),A!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(A).buffer))},reset:v,resetDefaultState:m,dispose:function(){v();for(let g in i){let x=i[g];for(let y in x){let M=x[y];for(let A in M)c(M[A].object),delete M[A];delete x[y]}delete i[g]}},releaseStatesOfGeometry:function(g){if(i[g.id]===void 0)return;let x=i[g.id];for(let y in x){let M=x[y];for(let A in M)c(M[A].object),delete M[A];delete x[y]}delete i[g.id]},releaseStatesOfProgram:function(g){for(let x in i){let y=i[x];if(y[g.id]===void 0)continue;let M=y[g.id];for(let A in M)c(M[A].object),delete M[A];delete y[g.id]}},initAttributes:h,enableAttribute:d,disableUnusedAttributes:p}}function Xp(n,e,t){let i;function r(s,a,l){l!==0&&(n.drawArraysInstanced(i,s,a,l),t.update(a,i,l))}this.setMode=function(s){i=s},this.render=function(s,a){n.drawArrays(i,s,a),t.update(a,i,1)},this.renderInstances=r,this.renderMultiDraw=function(s,a,l){if(l===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,s,0,a,0,l);let c=0;for(let o=0;o<l;o++)c+=a[o];t.update(c,i,1)},this.renderMultiDrawInstances=function(s,a,l,c){if(l===0)return;let o=e.get("WEBGL_multi_draw");if(o===null)for(let h=0;h<s.length;h++)r(s[h],a[h],c[h]);else{o.multiDrawArraysInstancedWEBGL(i,s,0,a,0,c,0,l);let h=0;for(let d=0;d<l;d++)h+=a[d]*c[d];t.update(h,i,1)}}}function qp(n,e,t,i){let r;function s(u){if(u==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";u="mediump"}return u==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let a=t.precision!==void 0?t.precision:"highp",l=s(a);l!==a&&(console.warn("THREE.WebGLRenderer:",a,"not supported, using",l,"instead."),a=l);let c=t.logarithmicDepthBuffer===!0,o=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),h=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),d=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS);return{isWebGL2:!0,getMaxAnisotropy:function(){if(r!==void 0)return r;if(e.has("EXT_texture_filter_anisotropic")===!0){let u=e.get("EXT_texture_filter_anisotropic");r=n.getParameter(u.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else r=0;return r},getMaxPrecision:s,textureFormatReadable:function(u){return u===fn||i.convert(u)===n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(u){let p=u===Sr&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(u!==Cn&&i.convert(u)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE)&&u!==Rn&&!p)},precision:a,logarithmicDepthBuffer:c,reversedDepthBuffer:o,maxTextures:h,maxVertexTextures:d,maxTextureSize:n.getParameter(n.MAX_TEXTURE_SIZE),maxCubemapSize:n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),maxAttributes:n.getParameter(n.MAX_VERTEX_ATTRIBS),maxVertexUniforms:n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),maxVaryings:n.getParameter(n.MAX_VARYING_VECTORS),maxFragmentUniforms:n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),vertexTextures:d>0,maxSamples:n.getParameter(n.MAX_SAMPLES)}}function Yp(n){let e=this,t=null,i=0,r=!1,s=!1,a=new yn,l=new Oe,c={value:null,needsUpdate:!1};function o(h,d,u,p){let f=h!==null?h.length:0,v=null;if(f!==0){if(v=c.value,p!==!0||v===null){let m=u+4*f,g=d.matrixWorldInverse;l.getNormalMatrix(g),(v===null||v.length<m)&&(v=new Float32Array(m));for(let x=0,y=u;x!==f;++x,y+=4)a.copy(h[x]).applyMatrix4(g,l),a.normal.toArray(v,y),v[y+3]=a.constant}c.value=v,c.needsUpdate=!0}return e.numPlanes=f,e.numIntersection=0,v}this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(h,d){let u=h.length!==0||d||i!==0||r;return r=d,i=h.length,u},this.beginShadows=function(){s=!0,o(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(h,d){t=o(h,d,0)},this.setState=function(h,d,u){let p=h.clippingPlanes,f=h.clipIntersection,v=h.clipShadows,m=n.get(h);if(!r||p===null||p.length===0||s&&!v)s?o(null):(function(){c.value!==t&&(c.value=t,c.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0})();else{let g=s?0:i,x=4*g,y=m.clippingState||null;c.value=y,y=o(p,d,x,u);for(let M=0;M!==x;++M)y[M]=t[M];m.clippingState=y,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=g}}}function Zp(n){let e=new WeakMap;function t(r,s){return s===ro?r.mapping=Mr:s===so&&(r.mapping=Oi),r}function i(r){let s=r.target;s.removeEventListener("dispose",i);let a=e.get(s);a!==void 0&&(e.delete(s),a.dispose())}return{get:function(r){if(r&&r.isTexture){let s=r.mapping;if(s===ro||s===so){if(e.has(r))return t(e.get(r).texture,r.mapping);{let a=r.image;if(a&&a.height>0){let l=new xa(a.height);return l.fromEquirectangularTexture(n,r),e.set(r,l),r.addEventListener("dispose",i),t(l.texture,r.mapping)}return null}}}return r},dispose:function(){e=new WeakMap}}}var Fu=[.125,.215,.35,.446,.526,.582],Ss=20,bc=new gs,Ou=new Ce,Sc=null,Tc=0,wc=0,Ec=!1,Wi=(1+Math.sqrt(5))/2,Er=1/Wi,Bu=[new D(-Wi,Er,0),new D(Wi,Er,0),new D(-Er,0,Wi),new D(Er,0,Wi),new D(0,Wi,-Er),new D(0,Wi,Er),new D(-1,1,-1),new D(1,1,-1),new D(-1,1,1),new D(1,1,1)],Jp=new D,_o=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,i=.1,r=100,s={}){let{size:a=256,position:l=Jp}=s;Sc=this._renderer.getRenderTarget(),Tc=this._renderer.getActiveCubeFace(),wc=this._renderer.getActiveMipmapLevel(),Ec=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let c=this._allocateTargets();return c.depthBuffer=!0,this._sceneToCubeUV(e,i,r,c,l),t>0&&this._blur(c,0,0,t),this._applyPMREM(c),this._cleanup(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Gu(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=zu(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Sc,Tc,wc),this._renderer.xr.enabled=Ec,e.scissorTest=!1,vo(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===Mr||e.mapping===Oi?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Sc=this._renderer.getRenderTarget(),Tc=this._renderer.getActiveCubeFace(),wc=this._renderer.getActiveMipmapLevel(),Ec=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=t||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,i={magFilter:Sn,minFilter:Sn,generateMipmaps:!1,type:Sr,format:fn,colorSpace:Pi,depthBuffer:!1},r=ku(e,t,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=ku(e,t,i);let{_lodMax:s}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=(function(a){let l=[],c=[],o=[],h=a,d=a-4+1+Fu.length;for(let u=0;u<d;u++){let p=Math.pow(2,h);c.push(p);let f=1/p;u>a-4?f=Fu[u-a+4-1]:u===0&&(f=0),o.push(f);let v=1/(p-2),m=-v,g=1+v,x=[m,m,g,m,g,g,m,m,g,g,m,g],y=6,M=6,A=3,S=2,R=1,L=new Float32Array(A*M*y),I=new Float32Array(S*M*y),H=new Float32Array(R*M*y);for(let G=0;G<y;G++){let te=G%3*2/3-1,O=G>2?0:-1,U=[te,O,0,te+2/3,O,0,te+2/3,O+1,0,te,O,0,te+2/3,O+1,0,te,O+1,0];L.set(U,A*M*G),I.set(x,S*M*G);let B=[G,G,G,G,G,G];H.set(B,R*M*G)}let J=new Ye;J.setAttribute("position",new Ct(L,A)),J.setAttribute("uv",new Ct(I,S)),J.setAttribute("faceIndex",new Ct(H,R)),l.push(J),h>4&&h--}return{lodPlanes:l,sizeLods:c,sigmas:o}})(s)),this._blurMaterial=(function(a,l,c){let o=new Float32Array(Ss),h=new D(0,1,0);return new Tt({name:"SphericalGaussianBlur",defines:{n:Ss,CUBEUV_TEXEL_WIDTH:1/l,CUBEUV_TEXEL_HEIGHT:1/c,CUBEUV_MAX_MIP:`${a}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:o},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:h}},vertexShader:Fc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:mi,depthTest:!1,depthWrite:!1})})(s,e,t)}return r}_compileMaterial(e){let t=new Je(this._lodPlanes[0],e);this._renderer.compile(t,bc)}_sceneToCubeUV(e,t,i,r,s){let a=new At(90,1,t,i),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],o=this._renderer,h=o.autoClear,d=o.toneMapping;o.getClearColor(Ou),o.toneMapping=Zn,o.autoClear=!1,o.state.buffers.depth.getReversed()&&(o.setRenderTarget(r),o.clearDepth(),o.setRenderTarget(null));let u=new st({name:"PMREM.Background",side:zt,depthWrite:!1,depthTest:!1}),p=new Je(new Xn,u),f=!1,v=e.background;v?v.isColor&&(u.color.copy(v),e.background=null,f=!0):(u.color.copy(Ou),f=!0);for(let m=0;m<6;m++){let g=m%3;g===0?(a.up.set(0,l[m],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x+c[m],s.y,s.z)):g===1?(a.up.set(0,0,l[m]),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y+c[m],s.z)):(a.up.set(0,l[m],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y,s.z+c[m]));let x=this._cubeSize;vo(r,g*x,m>2?x:0,x,x),o.setRenderTarget(r),f&&o.render(p,a),o.render(e,a)}p.geometry.dispose(),p.material.dispose(),o.toneMapping=d,o.autoClear=h,e.background=v}_textureToCubeUV(e,t){let i=this._renderer,r=e.mapping===Mr||e.mapping===Oi;r?(this._cubemapMaterial===null&&(this._cubemapMaterial=Gu()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=zu());let s=r?this._cubemapMaterial:this._equirectMaterial,a=new Je(this._lodPlanes[0],s);s.uniforms.envMap.value=e;let l=this._cubeSize;vo(t,0,0,3*l,2*l),i.setRenderTarget(t),i.render(a,bc)}_applyPMREM(e){let t=this._renderer,i=t.autoClear;t.autoClear=!1;let r=this._lodPlanes.length;for(let s=1;s<r;s++){let a=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),l=Bu[(r-s-1)%Bu.length];this._blur(e,s-1,s,a,l)}t.autoClear=i}_blur(e,t,i,r,s){let a=this._pingPongRenderTarget;this._halfBlur(e,a,t,i,r,"latitudinal",s),this._halfBlur(a,e,i,i,r,"longitudinal",s)}_halfBlur(e,t,i,r,s,a,l){let c=this._renderer,o=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=new Je(this._lodPlanes[r],o),d=o.uniforms,u=this._sizeLods[i]-1,p=isFinite(s)?Math.PI/(2*u):2*Math.PI/39,f=s/p,v=isFinite(s)?1+Math.floor(3*f):Ss;v>Ss&&console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${v} samples when the maximum is set to 20`);let m=[],g=0;for(let M=0;M<Ss;++M){let A=M/f,S=Math.exp(-A*A/2);m.push(S),M===0?g+=S:M<v&&(g+=2*S)}for(let M=0;M<m.length;M++)m[M]=m[M]/g;d.envMap.value=e.texture,d.samples.value=v,d.weights.value=m,d.latitudinal.value=a==="latitudinal",l&&(d.poleAxis.value=l);let{_lodMax:x}=this;d.dTheta.value=p,d.mipInt.value=x-i;let y=this._sizeLods[r];vo(t,3*y*(r>x-4?r-x+4:0),4*(this._cubeSize-y),3*y,2*y),c.setRenderTarget(t),c.render(h,bc)}};function ku(n,e,t){let i=new Tn(n,e,t);return i.texture.mapping=_s,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function vo(n,e,t,i,r){n.viewport.set(e,t,i,r),n.scissor.set(e,t,i,r)}function zu(){return new Tt({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Fc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:mi,depthTest:!1,depthWrite:!1})}function Gu(){return new Tt({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Fc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:mi,depthTest:!1,depthWrite:!1})}function Fc(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Kp(n){let e=new WeakMap,t=null;function i(r){let s=r.target;s.removeEventListener("dispose",i);let a=e.get(s);a!==void 0&&(e.delete(s),a.dispose())}return{get:function(r){if(r&&r.isTexture){let s=r.mapping,a=s===ro||s===so,l=s===Mr||s===Oi;if(a||l){let c=e.get(r),o=c!==void 0?c.texture.pmremVersion:0;if(r.isRenderTargetTexture&&r.pmremVersion!==o)return t===null&&(t=new _o(n)),c=a?t.fromEquirectangular(r,c):t.fromCubemap(r,c),c.texture.pmremVersion=r.pmremVersion,e.set(r,c),c.texture;if(c!==void 0)return c.texture;{let h=r.image;return a&&h&&h.height>0||l&&h&&(function(d){let u=0,p=6;for(let f=0;f<p;f++)d[f]!==void 0&&u++;return u===p})(h)?(t===null&&(t=new _o(n)),c=a?t.fromEquirectangular(r):t.fromCubemap(r),c.texture.pmremVersion=r.pmremVersion,e.set(r,c),r.addEventListener("dispose",i),c.texture):null}}}return r},dispose:function(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}}}function $p(n){let e={};function t(i){if(e[i]!==void 0)return e[i];let r;switch(i){case"WEBGL_depth_texture":r=n.getExtension("WEBGL_depth_texture")||n.getExtension("MOZ_WEBGL_depth_texture")||n.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":r=n.getExtension("EXT_texture_filter_anisotropic")||n.getExtension("MOZ_EXT_texture_filter_anisotropic")||n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":r=n.getExtension("WEBGL_compressed_texture_s3tc")||n.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":r=n.getExtension("WEBGL_compressed_texture_pvrtc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:r=n.getExtension(i)}return e[i]=r,r}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let r=t(i);return r===null&&lr("THREE.WebGLRenderer: "+i+" extension not supported."),r}}}function Qp(n,e,t,i){let r={},s=new WeakMap;function a(c){let o=c.target;o.index!==null&&e.remove(o.index);for(let d in o.attributes)e.remove(o.attributes[d]);o.removeEventListener("dispose",a),delete r[o.id];let h=s.get(o);h&&(e.remove(h),s.delete(o)),i.releaseStatesOfGeometry(o),o.isInstancedBufferGeometry===!0&&delete o._maxInstanceCount,t.memory.geometries--}function l(c){let o=[],h=c.index,d=c.attributes.position,u=0;if(h!==null){let v=h.array;u=h.version;for(let m=0,g=v.length;m<g;m+=3){let x=v[m+0],y=v[m+1],M=v[m+2];o.push(x,y,y,M,M,x)}}else{if(d===void 0)return;{let v=d.array;u=d.version;for(let m=0,g=v.length/3-1;m<g;m+=3){let x=m+0,y=m+1,M=m+2;o.push(x,y,y,M,M,x)}}}let p=new(vc(o)?Qr:$r)(o,1);p.version=u;let f=s.get(c);f&&e.remove(f),s.set(c,p)}return{get:function(c,o){return r[o.id]===!0||(o.addEventListener("dispose",a),r[o.id]=!0,t.memory.geometries++),o},update:function(c){let o=c.attributes;for(let h in o)e.update(o[h],n.ARRAY_BUFFER)},getWireframeAttribute:function(c){let o=s.get(c);if(o){let h=c.index;h!==null&&o.version<h.version&&l(c)}else l(c);return s.get(c)}}}function ef(n,e,t){let i,r,s;function a(l,c,o){o!==0&&(n.drawElementsInstanced(i,c,r,l*s,o),t.update(c,i,o))}this.setMode=function(l){i=l},this.setIndex=function(l){r=l.type,s=l.bytesPerElement},this.render=function(l,c){n.drawElements(i,c,r,l*s),t.update(c,i,1)},this.renderInstances=a,this.renderMultiDraw=function(l,c,o){if(o===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,c,0,r,l,0,o);let h=0;for(let d=0;d<o;d++)h+=c[d];t.update(h,i,1)},this.renderMultiDrawInstances=function(l,c,o,h){if(o===0)return;let d=e.get("WEBGL_multi_draw");if(d===null)for(let u=0;u<l.length;u++)a(l[u]/s,c[u],h[u]);else{d.multiDrawElementsInstancedWEBGL(i,c,0,r,l,0,h,0,o);let u=0;for(let p=0;p<o;p++)u+=c[p]*h[p];t.update(u,i,1)}}}function tf(n){let e={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:{geometries:0,textures:0},render:e,programs:null,autoReset:!0,reset:function(){e.calls=0,e.triangles=0,e.points=0,e.lines=0},update:function(t,i,r){switch(e.calls++,i){case n.TRIANGLES:e.triangles+=r*(t/3);break;case n.LINES:e.lines+=r*(t/2);break;case n.LINE_STRIP:e.lines+=r*(t-1);break;case n.LINE_LOOP:e.lines+=r*t;break;case n.POINTS:e.points+=r*t;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",i)}}}}function nf(n,e,t){let i=new WeakMap,r=new Ke;return{update:function(s,a,l){let c=s.morphTargetInfluences,o=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,h=o!==void 0?o.length:0,d=i.get(a);if(d===void 0||d.count!==h){let L=function(){S.dispose(),i.delete(a),a.removeEventListener("dispose",L)};d!==void 0&&d.texture.dispose();let u=a.morphAttributes.position!==void 0,p=a.morphAttributes.normal!==void 0,f=a.morphAttributes.color!==void 0,v=a.morphAttributes.position||[],m=a.morphAttributes.normal||[],g=a.morphAttributes.color||[],x=0;u===!0&&(x=1),p===!0&&(x=2),f===!0&&(x=3);let y=a.attributes.position.count*x,M=1;y>e.maxTextureSize&&(M=Math.ceil(y/e.maxTextureSize),y=e.maxTextureSize);let A=new Float32Array(y*M*4*h),S=new Kr(A,y,M,h);S.type=Rn,S.needsUpdate=!0;let R=4*x;for(let I=0;I<h;I++){let H=v[I],J=m[I],G=g[I],te=y*M*4*I;for(let O=0;O<H.count;O++){let U=O*R;u===!0&&(r.fromBufferAttribute(H,O),A[te+U+0]=r.x,A[te+U+1]=r.y,A[te+U+2]=r.z,A[te+U+3]=0),p===!0&&(r.fromBufferAttribute(J,O),A[te+U+4]=r.x,A[te+U+5]=r.y,A[te+U+6]=r.z,A[te+U+7]=0),f===!0&&(r.fromBufferAttribute(G,O),A[te+U+8]=r.x,A[te+U+9]=r.y,A[te+U+10]=r.z,A[te+U+11]=G.itemSize===4?r.w:1)}}d={count:h,texture:S,size:new ue(y,M)},i.set(a,d),a.addEventListener("dispose",L)}if(s.isInstancedMesh===!0&&s.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",s.morphTexture,t);else{let u=0;for(let f=0;f<c.length;f++)u+=c[f];let p=a.morphTargetsRelative?1:1-u;l.getUniforms().setValue(n,"morphTargetBaseInfluence",p),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(n,"morphTargetsTextureSize",d.size)}}}function rf(n,e,t,i){let r=new WeakMap;function s(a){let l=a.target;l.removeEventListener("dispose",s),t.remove(l.instanceMatrix),l.instanceColor!==null&&t.remove(l.instanceColor)}return{update:function(a){let l=i.render.frame,c=a.geometry,o=e.get(a,c);if(r.get(o)!==l&&(e.update(o),r.set(o,l)),a.isInstancedMesh&&(a.hasEventListener("dispose",s)===!1&&a.addEventListener("dispose",s),r.get(a)!==l&&(t.update(a.instanceMatrix,n.ARRAY_BUFFER),a.instanceColor!==null&&t.update(a.instanceColor,n.ARRAY_BUFFER),r.set(a,l))),a.isSkinnedMesh){let h=a.skeleton;r.get(h)!==l&&(h.update(),r.set(h,l))}return o},dispose:function(){r=new WeakMap}}}var ad=new Wt,Vu=new is(1,1),od=new Kr,ld=new ga,cd=new es,Hu=[],Wu=[],ju=new Float32Array(16),Xu=new Float32Array(9),qu=new Float32Array(4);function Cr(n,e,t){let i=n[0];if(i<=0||i>0)return n;let r=e*t,s=Hu[r];if(s===void 0&&(s=new Float32Array(r),Hu[r]=s),e!==0){i.toArray(s,0);for(let a=1,l=0;a!==e;++a)l+=t,n[a].toArray(s,l)}return s}function gt(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function vt(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function Mo(n,e){let t=Wu[e];t===void 0&&(t=new Int32Array(e),Wu[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function sf(n,e){let t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function af(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(gt(t,e))return;n.uniform2fv(this.addr,e),vt(t,e)}}function of(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)t[0]===e.r&&t[1]===e.g&&t[2]===e.b||(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(gt(t,e))return;n.uniform3fv(this.addr,e),vt(t,e)}}function lf(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(gt(t,e))return;n.uniform4fv(this.addr,e),vt(t,e)}}function cf(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(gt(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),vt(t,e)}else{if(gt(t,i))return;qu.set(i),n.uniformMatrix2fv(this.addr,!1,qu),vt(t,i)}}function hf(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(gt(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),vt(t,e)}else{if(gt(t,i))return;Xu.set(i),n.uniformMatrix3fv(this.addr,!1,Xu),vt(t,i)}}function uf(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(gt(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),vt(t,e)}else{if(gt(t,i))return;ju.set(i),n.uniformMatrix4fv(this.addr,!1,ju),vt(t,i)}}function df(n,e){let t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function pf(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(gt(t,e))return;n.uniform2iv(this.addr,e),vt(t,e)}}function ff(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(gt(t,e))return;n.uniform3iv(this.addr,e),vt(t,e)}}function mf(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(gt(t,e))return;n.uniform4iv(this.addr,e),vt(t,e)}}function gf(n,e){let t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function vf(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(gt(t,e))return;n.uniform2uiv(this.addr,e),vt(t,e)}}function xf(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(gt(t,e))return;n.uniform3uiv(this.addr,e),vt(t,e)}}function _f(n,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(gt(t,e))return;n.uniform4uiv(this.addr,e),vt(t,e)}}function yf(n,e,t){let i=this.cache,r=t.allocateTextureUnit(),s;i[0]!==r&&(n.uniform1i(this.addr,r),i[0]=r),this.type===n.SAMPLER_2D_SHADOW?(Vu.compareFunction=mc,s=Vu):s=ad,t.setTexture2D(e||s,r)}function Mf(n,e,t){let i=this.cache,r=t.allocateTextureUnit();i[0]!==r&&(n.uniform1i(this.addr,r),i[0]=r),t.setTexture3D(e||ld,r)}function bf(n,e,t){let i=this.cache,r=t.allocateTextureUnit();i[0]!==r&&(n.uniform1i(this.addr,r),i[0]=r),t.setTextureCube(e||cd,r)}function Sf(n,e,t){let i=this.cache,r=t.allocateTextureUnit();i[0]!==r&&(n.uniform1i(this.addr,r),i[0]=r),t.setTexture2DArray(e||od,r)}function Tf(n,e){n.uniform1fv(this.addr,e)}function wf(n,e){let t=Cr(e,this.size,2);n.uniform2fv(this.addr,t)}function Ef(n,e){let t=Cr(e,this.size,3);n.uniform3fv(this.addr,t)}function Af(n,e){let t=Cr(e,this.size,4);n.uniform4fv(this.addr,t)}function Cf(n,e){let t=Cr(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function Rf(n,e){let t=Cr(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function Pf(n,e){let t=Cr(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function If(n,e){n.uniform1iv(this.addr,e)}function Lf(n,e){n.uniform2iv(this.addr,e)}function Df(n,e){n.uniform3iv(this.addr,e)}function Uf(n,e){n.uniform4iv(this.addr,e)}function Nf(n,e){n.uniform1uiv(this.addr,e)}function Ff(n,e){n.uniform2uiv(this.addr,e)}function Of(n,e){n.uniform3uiv(this.addr,e)}function Bf(n,e){n.uniform4uiv(this.addr,e)}function kf(n,e,t){let i=this.cache,r=e.length,s=Mo(t,r);gt(i,s)||(n.uniform1iv(this.addr,s),vt(i,s));for(let a=0;a!==r;++a)t.setTexture2D(e[a]||ad,s[a])}function zf(n,e,t){let i=this.cache,r=e.length,s=Mo(t,r);gt(i,s)||(n.uniform1iv(this.addr,s),vt(i,s));for(let a=0;a!==r;++a)t.setTexture3D(e[a]||ld,s[a])}function Gf(n,e,t){let i=this.cache,r=e.length,s=Mo(t,r);gt(i,s)||(n.uniform1iv(this.addr,s),vt(i,s));for(let a=0;a!==r;++a)t.setTextureCube(e[a]||cd,s[a])}function Vf(n,e,t){let i=this.cache,r=e.length,s=Mo(t,r);gt(i,s)||(n.uniform1iv(this.addr,s),vt(i,s));for(let a=0;a!==r;++a)t.setTexture2DArray(e[a]||od,s[a])}var Cc=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=(function(r){switch(r){case 5126:return sf;case 35664:return af;case 35665:return of;case 35666:return lf;case 35674:return cf;case 35675:return hf;case 35676:return uf;case 5124:case 35670:return df;case 35667:case 35671:return pf;case 35668:case 35672:return ff;case 35669:case 35673:return mf;case 5125:return gf;case 36294:return vf;case 36295:return xf;case 36296:return _f;case 35678:case 36198:case 36298:case 36306:case 35682:return yf;case 35679:case 36299:case 36307:return Mf;case 35680:case 36300:case 36308:case 36293:return bf;case 36289:case 36303:case 36311:case 36292:return Sf}})(t.type)}},Rc=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=(function(r){switch(r){case 5126:return Tf;case 35664:return wf;case 35665:return Ef;case 35666:return Af;case 35674:return Cf;case 35675:return Rf;case 35676:return Pf;case 5124:case 35670:return If;case 35667:case 35671:return Lf;case 35668:case 35672:return Df;case 35669:case 35673:return Uf;case 5125:return Nf;case 36294:return Ff;case 36295:return Of;case 36296:return Bf;case 35678:case 36198:case 36298:case 36306:case 35682:return kf;case 35679:case 36299:case 36307:return zf;case 35680:case 36300:case 36308:case 36293:return Gf;case 36289:case 36303:case 36311:case 36292:return Vf}})(t.type)}},Pc=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let r=this.seq;for(let s=0,a=r.length;s!==a;++s){let l=r[s];l.setValue(e,t[l.id],i)}}},Ac=/(\w+)(\])?(\[|\.)?/g;function Yu(n,e){n.seq.push(e),n.map[e.id]=e}function Hf(n,e,t){let i=n.name,r=i.length;for(Ac.lastIndex=0;;){let s=Ac.exec(i),a=Ac.lastIndex,l=s[1],c=s[2]==="]",o=s[3];if(c&&(l|=0),o===void 0||o==="["&&a+2===r){Yu(t,o===void 0?new Cc(l,n,e):new Rc(l,n,e));break}{let h=t.map[l];h===void 0&&(h=new Pc(l),Yu(t,h)),t=h}}}var Ar=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<i;++r){let s=e.getActiveUniform(t,r);Hf(s,e.getUniformLocation(t,s.name),this)}}setValue(e,t,i,r){let s=this.map[t];s!==void 0&&s.setValue(e,i,r)}setOptional(e,t,i){let r=t[i];r!==void 0&&this.setValue(e,i,r)}static upload(e,t,i,r){for(let s=0,a=t.length;s!==a;++s){let l=t[s],c=i[l.id];c.needsUpdate!==!1&&l.setValue(e,c.value,r)}}static seqWithValue(e,t){let i=[];for(let r=0,s=e.length;r!==s;++r){let a=e[r];a.id in t&&i.push(a)}return i}};function Zu(n,e,t){let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}var Wf=0,Ju=new Oe;function Ku(n,e,t){let i=n.getShaderParameter(e,n.COMPILE_STATUS),r=(n.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";let s=/ERROR: 0:(\d+)/.exec(r);if(s){let a=parseInt(s[1]);return t.toUpperCase()+`

`+r+`

`+(function(l,c){let o=l.split(`
`),h=[],d=Math.max(c-6,0),u=Math.min(c+6,o.length);for(let p=d;p<u;p++){let f=p+1;h.push(`${f===c?">":" "} ${f}: ${o[p]}`)}return h.join(`
`)})(n.getShaderSource(e),a)}return r}function jf(n,e){let t=(function(i){Ze._getMatrix(Ju,Ze.workingColorSpace,i);let r=`mat3( ${Ju.elements.map(s=>s.toFixed(4))} )`;switch(Ze.getTransfer(i)){case Yr:return[r,"LinearTransferOETF"];case $e:return[r,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",i),[r,"LinearTransferOETF"]}})(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function Xf(n,e){let t;switch(e){case ou:t="Linear";break;case lu:t="Reinhard";break;case cu:t="Cineon";break;case hu:t="ACESFilmic";break;case du:t="AgX";break;case pu:t="Neutral";break;case uu:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var xo=new D;function qf(){return Ze.getLuminanceCoefficients(xo),["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${xo.x.toFixed(4)}, ${xo.y.toFixed(4)}, ${xo.z.toFixed(4)} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Ts(n){return n!==""}function $u(n,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Qu(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var Yf=/^[ \t]*#include +<([\w\d./]+)>/gm;function Ic(n){return n.replace(Yf,Jf)}var Zf=new Map;function Jf(n,e){let t=ke[e];if(t===void 0){let i=Zf.get(e);if(i===void 0)throw new Error("Can not resolve #include <"+e+">");t=ke[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i)}return Ic(t)}var Kf=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function ed(n){return n.replace(Kf,$f)}function $f(n,e,t,i){let r="";for(let s=parseInt(e);s<parseInt(t);s++)r+=i.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return r}function td(n){let e=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function Qf(n,e,t,i){let r=n.getContext(),s=t.defines,a=t.vertexShader,l=t.fragmentShader,c=(function(J){let G="SHADOWMAP_TYPE_BASIC";return J.shadowMapType===Pl?G="SHADOWMAP_TYPE_PCF":J.shadowMapType===Oh?G="SHADOWMAP_TYPE_PCF_SOFT":J.shadowMapType===An&&(G="SHADOWMAP_TYPE_VSM"),G})(t),o=(function(J){let G="ENVMAP_TYPE_CUBE";if(J.envMap)switch(J.envMapMode){case Mr:case Oi:G="ENVMAP_TYPE_CUBE";break;case _s:G="ENVMAP_TYPE_CUBE_UV"}return G})(t),h=(function(J){let G="ENVMAP_MODE_REFLECTION";return J.envMap&&J.envMapMode===Oi&&(G="ENVMAP_MODE_REFRACTION"),G})(t),d=(function(J){let G="ENVMAP_BLENDING_NONE";if(J.envMap)switch(J.combine){case ru:G="ENVMAP_BLENDING_MULTIPLY";break;case su:G="ENVMAP_BLENDING_MIX";break;case au:G="ENVMAP_BLENDING_ADD"}return G})(t),u=(function(J){let G=J.envMapCubeUVHeight;if(G===null)return null;let te=Math.log2(G)-2,O=1/G;return{texelWidth:1/(3*Math.max(Math.pow(2,te),112)),texelHeight:O,maxMip:te}})(t),p=(function(J){return[J.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",J.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ts).join(`
`)})(t),f=(function(J){let G=[];for(let te in J){let O=J[te];O!==!1&&G.push("#define "+te+" "+O)}return G.join(`
`)})(s),v=r.createProgram(),m,g,x=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ts).join(`
`),m.length>0&&(m+=`
`),g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ts).join(`
`),g.length>0&&(g+=`
`)):(m=[td(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ts).join(`
`),g=[td(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+o:"",t.envMap?"#define "+h:"",t.envMap?"#define "+d:"",u?"#define CUBEUV_TEXEL_WIDTH "+u.texelWidth:"",u?"#define CUBEUV_TEXEL_HEIGHT "+u.texelHeight:"",u?"#define CUBEUV_MAX_MIP "+u.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Zn?"#define TONE_MAPPING":"",t.toneMapping!==Zn?ke.tonemapping_pars_fragment:"",t.toneMapping!==Zn?Xf("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",ke.colorspace_pars_fragment,jf("linearToOutputTexel",t.outputColorSpace),qf(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Ts).join(`
`)),a=Ic(a),a=$u(a,t),a=Qu(a,t),l=Ic(l),l=$u(l,t),l=Qu(l,t),a=ed(a),l=ed(l),t.isRawShaderMaterial!==!0&&(x=`#version 300 es
`,m=[p,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+m,g=["#define varying in",t.glslVersion===gc?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===gc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let y=x+m+a,M=x+g+l,A=Zu(r,r.VERTEX_SHADER,y),S=Zu(r,r.FRAGMENT_SHADER,M);function R(J){if(n.debug.checkShaderErrors){let G=r.getProgramInfoLog(v)||"",te=r.getShaderInfoLog(A)||"",O=r.getShaderInfoLog(S)||"",U=G.trim(),B=te.trim(),Y=O.trim(),K=!0,ne=!0;if(r.getProgramParameter(v,r.LINK_STATUS)===!1)if(K=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(r,v,A,S);else{let oe=Ku(r,A,"vertex"),ce=Ku(r,S,"fragment");console.error("THREE.WebGLProgram: Shader Error "+r.getError()+" - VALIDATE_STATUS "+r.getProgramParameter(v,r.VALIDATE_STATUS)+`

Material Name: `+J.name+`
Material Type: `+J.type+`

Program Info Log: `+U+`
`+oe+`
`+ce)}else U!==""?console.warn("THREE.WebGLProgram: Program Info Log:",U):B!==""&&Y!==""||(ne=!1);ne&&(J.diagnostics={runnable:K,programLog:U,vertexShader:{log:B,prefix:m},fragmentShader:{log:Y,prefix:g}})}r.deleteShader(A),r.deleteShader(S),L=new Ar(r,v),I=(function(G,te){let O={},U=G.getProgramParameter(te,G.ACTIVE_ATTRIBUTES);for(let B=0;B<U;B++){let Y=G.getActiveAttrib(te,B),K=Y.name,ne=1;Y.type===G.FLOAT_MAT2&&(ne=2),Y.type===G.FLOAT_MAT3&&(ne=3),Y.type===G.FLOAT_MAT4&&(ne=4),O[K]={type:Y.type,location:G.getAttribLocation(te,K),locationSize:ne}}return O})(r,v)}let L,I;r.attachShader(v,A),r.attachShader(v,S),t.index0AttributeName!==void 0?r.bindAttribLocation(v,0,t.index0AttributeName):t.morphTargets===!0&&r.bindAttribLocation(v,0,"position"),r.linkProgram(v),this.getUniforms=function(){return L===void 0&&R(this),L},this.getAttributes=function(){return I===void 0&&R(this),I};let H=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return H===!1&&(H=r.getProgramParameter(v,37297)),H},this.destroy=function(){i.releaseStatesOfProgram(this),r.deleteProgram(v),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=Wf++,this.cacheKey=e,this.usedTimes=1,this.program=v,this.vertexShader=A,this.fragmentShader=S,this}var em=0,Lc=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,i=e.fragmentShader,r=this._getShaderStage(t),s=this._getShaderStage(i),a=this._getShaderCacheForMaterial(e);return a.has(r)===!1&&(a.add(r),r.usedTimes++),a.has(s)===!1&&(a.add(s),s.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new Dc(e),t.set(e,i)),i}},Dc=class{constructor(e){this.id=em++,this.code=e,this.usedTimes=0}};function tm(n,e,t,i,r,s,a){let l=new hr,c=new Lc,o=new Set,h=[],d=r.logarithmicDepthBuffer,u=r.vertexTextures,p=r.precision,f={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function v(m){return o.add(m),m===0?"uv":`uv${m}`}return{getParameters:function(m,g,x,y,M){let A=y.fog,S=M.geometry,R=m.isMeshStandardMaterial?y.environment:null,L=(m.isMeshStandardMaterial?t:e).get(m.envMap||R),I=L&&L.mapping===_s?L.image.height:null,H=f[m.type];m.precision!==null&&(p=r.getMaxPrecision(m.precision),p!==m.precision&&console.warn("THREE.WebGLProgram.getParameters:",m.precision,"not supported, using",p,"instead."));let J=S.morphAttributes.position||S.morphAttributes.normal||S.morphAttributes.color,G=J!==void 0?J.length:0,te,O,U,B,Y=0;if(S.morphAttributes.position!==void 0&&(Y=1),S.morphAttributes.normal!==void 0&&(Y=2),S.morphAttributes.color!==void 0&&(Y=3),H){let Pt=Pn[H];te=Pt.vertexShader,O=Pt.fragmentShader}else te=m.vertexShader,O=m.fragmentShader,c.update(m),U=c.getVertexShaderID(m),B=c.getFragmentShaderID(m);let K=n.getRenderTarget(),ne=n.state.buffers.depth.getReversed(),oe=M.isInstancedMesh===!0,ce=M.isBatchedMesh===!0,q=!!m.map,W=!!m.matcap,Z=!!L,$=!!m.aoMap,ae=!!m.lightMap,pe=!!m.bumpMap,w=!!m.normalMap,P=!!m.displacementMap,V=!!m.emissiveMap,T=!!m.metalnessMap,_=!!m.roughnessMap,b=m.anisotropy>0,C=m.clearcoat>0,E=m.dispersion>0,z=m.iridescence>0,F=m.sheen>0,k=m.transmission>0,j=b&&!!m.anisotropyMap,re=C&&!!m.clearcoatMap,Q=C&&!!m.clearcoatNormalMap,he=C&&!!m.clearcoatRoughnessMap,me=z&&!!m.iridescenceMap,ge=z&&!!m.iridescenceThicknessMap,xe=F&&!!m.sheenColorMap,Ae=F&&!!m.sheenRoughnessMap,we=!!m.specularMap,fe=!!m.specularColorMap,be=!!m.specularIntensityMap,Ee=k&&!!m.transmissionMap,Qe=k&&!!m.thicknessMap,ye=!!m.gradientMap,je=!!m.alphaMap,ze=m.alphaTest>0,on=!!m.alphaHash,Nn=!!m.extensions,X=Zn;m.toneMapped&&(K!==null&&K.isXRRenderTarget!==!0||(X=n.toneMapping));let Mt={shaderID:H,shaderType:m.type,shaderName:m.name,vertexShader:te,fragmentShader:O,defines:m.defines,customVertexShaderID:U,customFragmentShaderID:B,isRawShaderMaterial:m.isRawShaderMaterial===!0,glslVersion:m.glslVersion,precision:p,batching:ce,batchingColor:ce&&M._colorsTexture!==null,instancing:oe,instancingColor:oe&&M.instanceColor!==null,instancingMorph:oe&&M.morphTexture!==null,supportsVertexTextures:u,outputColorSpace:K===null?n.outputColorSpace:K.isXRRenderTarget===!0?K.texture.colorSpace:Pi,alphaToCoverage:!!m.alphaToCoverage,map:q,matcap:W,envMap:Z,envMapMode:Z&&L.mapping,envMapCubeUVHeight:I,aoMap:$,lightMap:ae,bumpMap:pe,normalMap:w,displacementMap:u&&P,emissiveMap:V,normalMapObjectSpace:w&&m.normalMapType===yu,normalMapTangentSpace:w&&m.normalMapType===_u,metalnessMap:T,roughnessMap:_,anisotropy:b,anisotropyMap:j,clearcoat:C,clearcoatMap:re,clearcoatNormalMap:Q,clearcoatRoughnessMap:he,dispersion:E,iridescence:z,iridescenceMap:me,iridescenceThicknessMap:ge,sheen:F,sheenColorMap:xe,sheenRoughnessMap:Ae,specularMap:we,specularColorMap:fe,specularIntensityMap:be,transmission:k,transmissionMap:Ee,thicknessMap:Qe,gradientMap:ye,opaque:m.transparent===!1&&m.blending===Fi&&m.alphaToCoverage===!1,alphaMap:je,alphaTest:ze,alphaHash:on,combine:m.combine,mapUv:q&&v(m.map.channel),aoMapUv:$&&v(m.aoMap.channel),lightMapUv:ae&&v(m.lightMap.channel),bumpMapUv:pe&&v(m.bumpMap.channel),normalMapUv:w&&v(m.normalMap.channel),displacementMapUv:P&&v(m.displacementMap.channel),emissiveMapUv:V&&v(m.emissiveMap.channel),metalnessMapUv:T&&v(m.metalnessMap.channel),roughnessMapUv:_&&v(m.roughnessMap.channel),anisotropyMapUv:j&&v(m.anisotropyMap.channel),clearcoatMapUv:re&&v(m.clearcoatMap.channel),clearcoatNormalMapUv:Q&&v(m.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:he&&v(m.clearcoatRoughnessMap.channel),iridescenceMapUv:me&&v(m.iridescenceMap.channel),iridescenceThicknessMapUv:ge&&v(m.iridescenceThicknessMap.channel),sheenColorMapUv:xe&&v(m.sheenColorMap.channel),sheenRoughnessMapUv:Ae&&v(m.sheenRoughnessMap.channel),specularMapUv:we&&v(m.specularMap.channel),specularColorMapUv:fe&&v(m.specularColorMap.channel),specularIntensityMapUv:be&&v(m.specularIntensityMap.channel),transmissionMapUv:Ee&&v(m.transmissionMap.channel),thicknessMapUv:Qe&&v(m.thicknessMap.channel),alphaMapUv:je&&v(m.alphaMap.channel),vertexTangents:!!S.attributes.tangent&&(w||b),vertexColors:m.vertexColors,vertexAlphas:m.vertexColors===!0&&!!S.attributes.color&&S.attributes.color.itemSize===4,pointsUvs:M.isPoints===!0&&!!S.attributes.uv&&(q||je),fog:!!A,useFog:m.fog===!0,fogExp2:!!A&&A.isFogExp2,flatShading:m.flatShading===!0&&m.wireframe===!1,sizeAttenuation:m.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:ne,skinning:M.isSkinnedMesh===!0,morphTargets:S.morphAttributes.position!==void 0,morphNormals:S.morphAttributes.normal!==void 0,morphColors:S.morphAttributes.color!==void 0,morphTargetsCount:G,morphTextureStride:Y,numDirLights:g.directional.length,numPointLights:g.point.length,numSpotLights:g.spot.length,numSpotLightMaps:g.spotLightMap.length,numRectAreaLights:g.rectArea.length,numHemiLights:g.hemi.length,numDirLightShadows:g.directionalShadowMap.length,numPointLightShadows:g.pointShadowMap.length,numSpotLightShadows:g.spotShadowMap.length,numSpotLightShadowsWithMaps:g.numSpotLightShadowsWithMaps,numLightProbes:g.numLightProbes,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:m.dithering,shadowMapEnabled:n.shadowMap.enabled&&x.length>0,shadowMapType:n.shadowMap.type,toneMapping:X,decodeVideoTexture:q&&m.map.isVideoTexture===!0&&Ze.getTransfer(m.map.colorSpace)===$e,decodeVideoTextureEmissive:V&&m.emissiveMap.isVideoTexture===!0&&Ze.getTransfer(m.emissiveMap.colorSpace)===$e,premultipliedAlpha:m.premultipliedAlpha,doubleSided:m.side===tt,flipSided:m.side===zt,useDepthPacking:m.depthPacking>=0,depthPacking:m.depthPacking||0,index0AttributeName:m.index0AttributeName,extensionClipCullDistance:Nn&&m.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Nn&&m.extensions.multiDraw===!0||ce)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:m.customProgramCacheKey()};return Mt.vertexUv1s=o.has(1),Mt.vertexUv2s=o.has(2),Mt.vertexUv3s=o.has(3),o.clear(),Mt},getProgramCacheKey:function(m){let g=[];if(m.shaderID?g.push(m.shaderID):(g.push(m.customVertexShaderID),g.push(m.customFragmentShaderID)),m.defines!==void 0)for(let x in m.defines)g.push(x),g.push(m.defines[x]);return m.isRawShaderMaterial===!1&&((function(x,y){x.push(y.precision),x.push(y.outputColorSpace),x.push(y.envMapMode),x.push(y.envMapCubeUVHeight),x.push(y.mapUv),x.push(y.alphaMapUv),x.push(y.lightMapUv),x.push(y.aoMapUv),x.push(y.bumpMapUv),x.push(y.normalMapUv),x.push(y.displacementMapUv),x.push(y.emissiveMapUv),x.push(y.metalnessMapUv),x.push(y.roughnessMapUv),x.push(y.anisotropyMapUv),x.push(y.clearcoatMapUv),x.push(y.clearcoatNormalMapUv),x.push(y.clearcoatRoughnessMapUv),x.push(y.iridescenceMapUv),x.push(y.iridescenceThicknessMapUv),x.push(y.sheenColorMapUv),x.push(y.sheenRoughnessMapUv),x.push(y.specularMapUv),x.push(y.specularColorMapUv),x.push(y.specularIntensityMapUv),x.push(y.transmissionMapUv),x.push(y.thicknessMapUv),x.push(y.combine),x.push(y.fogExp2),x.push(y.sizeAttenuation),x.push(y.morphTargetsCount),x.push(y.morphAttributeCount),x.push(y.numDirLights),x.push(y.numPointLights),x.push(y.numSpotLights),x.push(y.numSpotLightMaps),x.push(y.numHemiLights),x.push(y.numRectAreaLights),x.push(y.numDirLightShadows),x.push(y.numPointLightShadows),x.push(y.numSpotLightShadows),x.push(y.numSpotLightShadowsWithMaps),x.push(y.numLightProbes),x.push(y.shadowMapType),x.push(y.toneMapping),x.push(y.numClippingPlanes),x.push(y.numClipIntersection),x.push(y.depthPacking)})(g,m),(function(x,y){l.disableAll(),y.supportsVertexTextures&&l.enable(0),y.instancing&&l.enable(1),y.instancingColor&&l.enable(2),y.instancingMorph&&l.enable(3),y.matcap&&l.enable(4),y.envMap&&l.enable(5),y.normalMapObjectSpace&&l.enable(6),y.normalMapTangentSpace&&l.enable(7),y.clearcoat&&l.enable(8),y.iridescence&&l.enable(9),y.alphaTest&&l.enable(10),y.vertexColors&&l.enable(11),y.vertexAlphas&&l.enable(12),y.vertexUv1s&&l.enable(13),y.vertexUv2s&&l.enable(14),y.vertexUv3s&&l.enable(15),y.vertexTangents&&l.enable(16),y.anisotropy&&l.enable(17),y.alphaHash&&l.enable(18),y.batching&&l.enable(19),y.dispersion&&l.enable(20),y.batchingColor&&l.enable(21),y.gradientMap&&l.enable(22),x.push(l.mask),l.disableAll(),y.fog&&l.enable(0),y.useFog&&l.enable(1),y.flatShading&&l.enable(2),y.logarithmicDepthBuffer&&l.enable(3),y.reversedDepthBuffer&&l.enable(4),y.skinning&&l.enable(5),y.morphTargets&&l.enable(6),y.morphNormals&&l.enable(7),y.morphColors&&l.enable(8),y.premultipliedAlpha&&l.enable(9),y.shadowMapEnabled&&l.enable(10),y.doubleSided&&l.enable(11),y.flipSided&&l.enable(12),y.useDepthPacking&&l.enable(13),y.dithering&&l.enable(14),y.transmission&&l.enable(15),y.sheen&&l.enable(16),y.opaque&&l.enable(17),y.pointsUvs&&l.enable(18),y.decodeVideoTexture&&l.enable(19),y.decodeVideoTextureEmissive&&l.enable(20),y.alphaToCoverage&&l.enable(21),x.push(l.mask)})(g,m),g.push(n.outputColorSpace)),g.push(m.customProgramCacheKey),g.join()},getUniforms:function(m){let g=f[m.type],x;if(g){let y=Pn[g];x=Iu.clone(y.uniforms)}else x=m.uniforms;return x},acquireProgram:function(m,g){let x;for(let y=0,M=h.length;y<M;y++){let A=h[y];if(A.cacheKey===g){x=A,++x.usedTimes;break}}return x===void 0&&(x=new Qf(n,g,m,s),h.push(x)),x},releaseProgram:function(m){if(--m.usedTimes===0){let g=h.indexOf(m);h[g]=h[h.length-1],h.pop(),m.destroy()}},releaseShaderCache:function(m){c.remove(m)},programs:h,dispose:function(){c.dispose()}}}function nm(){let n=new WeakMap;return{has:function(e){return n.has(e)},get:function(e){let t=n.get(e);return t===void 0&&(t={},n.set(e,t)),t},remove:function(e){n.delete(e)},update:function(e,t,i){n.get(e)[t]=i},dispose:function(){n=new WeakMap}}}function im(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.z!==e.z?n.z-e.z:n.id-e.id}function nd(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function id(){let n=[],e=0,t=[],i=[],r=[];function s(a,l,c,o,h,d){let u=n[e];return u===void 0?(u={id:a.id,object:a,geometry:l,material:c,groupOrder:o,renderOrder:a.renderOrder,z:h,group:d},n[e]=u):(u.id=a.id,u.object=a,u.geometry=l,u.material=c,u.groupOrder=o,u.renderOrder=a.renderOrder,u.z=h,u.group=d),e++,u}return{opaque:t,transmissive:i,transparent:r,init:function(){e=0,t.length=0,i.length=0,r.length=0},push:function(a,l,c,o,h,d){let u=s(a,l,c,o,h,d);c.transmission>0?i.push(u):c.transparent===!0?r.push(u):t.push(u)},unshift:function(a,l,c,o,h,d){let u=s(a,l,c,o,h,d);c.transmission>0?i.unshift(u):c.transparent===!0?r.unshift(u):t.unshift(u)},finish:function(){for(let a=e,l=n.length;a<l;a++){let c=n[a];if(c.id===null)break;c.id=null,c.object=null,c.geometry=null,c.material=null,c.group=null}},sort:function(a,l){t.length>1&&t.sort(a||im),i.length>1&&i.sort(l||nd),r.length>1&&r.sort(l||nd)}}}function rm(){let n=new WeakMap;return{get:function(e,t){let i=n.get(e),r;return i===void 0?(r=new id,n.set(e,[r])):t>=i.length?(r=new id,i.push(r)):r=i[t],r},dispose:function(){n=new WeakMap}}}function sm(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new D,color:new Ce};break;case"SpotLight":t={position:new D,direction:new D,color:new Ce,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new D,color:new Ce,distance:0,decay:0};break;case"HemisphereLight":t={direction:new D,skyColor:new Ce,groundColor:new Ce};break;case"RectAreaLight":t={color:new Ce,position:new D,halfWidth:new D,halfHeight:new D}}return n[e.id]=t,t}}}var am=0;function om(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function lm(n){let e=new sm,t=(function(){let l={};return{get:function(c){if(l[c.id]!==void 0)return l[c.id];let o;switch(c.type){case"DirectionalLight":case"SpotLight":o={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ue};break;case"PointLight":o={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ue,shadowCameraNear:1,shadowCameraFar:1e3}}return l[c.id]=o,o}}})(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)i.probe.push(new D);let r=new D,s=new Ne,a=new Ne;return{setup:function(l){let c=0,o=0,h=0;for(let R=0;R<9;R++)i.probe[R].set(0,0,0);let d=0,u=0,p=0,f=0,v=0,m=0,g=0,x=0,y=0,M=0,A=0;l.sort(om);for(let R=0,L=l.length;R<L;R++){let I=l[R],H=I.color,J=I.intensity,G=I.distance,te=I.shadow&&I.shadow.map?I.shadow.map.texture:null;if(I.isAmbientLight)c+=H.r*J,o+=H.g*J,h+=H.b*J;else if(I.isLightProbe){for(let O=0;O<9;O++)i.probe[O].addScaledVector(I.sh.coefficients[O],J);A++}else if(I.isDirectionalLight){let O=e.get(I);if(O.color.copy(I.color).multiplyScalar(I.intensity),I.castShadow){let U=I.shadow,B=t.get(I);B.shadowIntensity=U.intensity,B.shadowBias=U.bias,B.shadowNormalBias=U.normalBias,B.shadowRadius=U.radius,B.shadowMapSize=U.mapSize,i.directionalShadow[d]=B,i.directionalShadowMap[d]=te,i.directionalShadowMatrix[d]=I.shadow.matrix,m++}i.directional[d]=O,d++}else if(I.isSpotLight){let O=e.get(I);O.position.setFromMatrixPosition(I.matrixWorld),O.color.copy(H).multiplyScalar(J),O.distance=G,O.coneCos=Math.cos(I.angle),O.penumbraCos=Math.cos(I.angle*(1-I.penumbra)),O.decay=I.decay,i.spot[p]=O;let U=I.shadow;if(I.map&&(i.spotLightMap[y]=I.map,y++,U.updateMatrices(I),I.castShadow&&M++),i.spotLightMatrix[p]=U.matrix,I.castShadow){let B=t.get(I);B.shadowIntensity=U.intensity,B.shadowBias=U.bias,B.shadowNormalBias=U.normalBias,B.shadowRadius=U.radius,B.shadowMapSize=U.mapSize,i.spotShadow[p]=B,i.spotShadowMap[p]=te,x++}p++}else if(I.isRectAreaLight){let O=e.get(I);O.color.copy(H).multiplyScalar(J),O.halfWidth.set(.5*I.width,0,0),O.halfHeight.set(0,.5*I.height,0),i.rectArea[f]=O,f++}else if(I.isPointLight){let O=e.get(I);if(O.color.copy(I.color).multiplyScalar(I.intensity),O.distance=I.distance,O.decay=I.decay,I.castShadow){let U=I.shadow,B=t.get(I);B.shadowIntensity=U.intensity,B.shadowBias=U.bias,B.shadowNormalBias=U.normalBias,B.shadowRadius=U.radius,B.shadowMapSize=U.mapSize,B.shadowCameraNear=U.camera.near,B.shadowCameraFar=U.camera.far,i.pointShadow[u]=B,i.pointShadowMap[u]=te,i.pointShadowMatrix[u]=I.shadow.matrix,g++}i.point[u]=O,u++}else if(I.isHemisphereLight){let O=e.get(I);O.skyColor.copy(I.color).multiplyScalar(J),O.groundColor.copy(I.groundColor).multiplyScalar(J),i.hemi[v]=O,v++}}f>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ve.LTC_FLOAT_1,i.rectAreaLTC2=ve.LTC_FLOAT_2):(i.rectAreaLTC1=ve.LTC_HALF_1,i.rectAreaLTC2=ve.LTC_HALF_2)),i.ambient[0]=c,i.ambient[1]=o,i.ambient[2]=h;let S=i.hash;S.directionalLength===d&&S.pointLength===u&&S.spotLength===p&&S.rectAreaLength===f&&S.hemiLength===v&&S.numDirectionalShadows===m&&S.numPointShadows===g&&S.numSpotShadows===x&&S.numSpotMaps===y&&S.numLightProbes===A||(i.directional.length=d,i.spot.length=p,i.rectArea.length=f,i.point.length=u,i.hemi.length=v,i.directionalShadow.length=m,i.directionalShadowMap.length=m,i.pointShadow.length=g,i.pointShadowMap.length=g,i.spotShadow.length=x,i.spotShadowMap.length=x,i.directionalShadowMatrix.length=m,i.pointShadowMatrix.length=g,i.spotLightMatrix.length=x+y-M,i.spotLightMap.length=y,i.numSpotLightShadowsWithMaps=M,i.numLightProbes=A,S.directionalLength=d,S.pointLength=u,S.spotLength=p,S.rectAreaLength=f,S.hemiLength=v,S.numDirectionalShadows=m,S.numPointShadows=g,S.numSpotShadows=x,S.numSpotMaps=y,S.numLightProbes=A,i.version=am++)},setupView:function(l,c){let o=0,h=0,d=0,u=0,p=0,f=c.matrixWorldInverse;for(let v=0,m=l.length;v<m;v++){let g=l[v];if(g.isDirectionalLight){let x=i.directional[o];x.direction.setFromMatrixPosition(g.matrixWorld),r.setFromMatrixPosition(g.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(f),o++}else if(g.isSpotLight){let x=i.spot[d];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(f),x.direction.setFromMatrixPosition(g.matrixWorld),r.setFromMatrixPosition(g.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(f),d++}else if(g.isRectAreaLight){let x=i.rectArea[u];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(f),a.identity(),s.copy(g.matrixWorld),s.premultiply(f),a.extractRotation(s),x.halfWidth.set(.5*g.width,0,0),x.halfHeight.set(0,.5*g.height,0),x.halfWidth.applyMatrix4(a),x.halfHeight.applyMatrix4(a),u++}else if(g.isPointLight){let x=i.point[h];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(f),h++}else if(g.isHemisphereLight){let x=i.hemi[p];x.direction.setFromMatrixPosition(g.matrixWorld),x.direction.transformDirection(f),p++}}},state:i}}function rd(n){let e=new lm(n),t=[],i=[],r={lightsArray:t,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:function(s){r.camera=s,t.length=0,i.length=0},state:r,setupLights:function(){e.setup(t)},setupLightsView:function(s){e.setupView(t,s)},pushLight:function(s){t.push(s)},pushShadow:function(s){i.push(s)}}}function cm(n){let e=new WeakMap;return{get:function(t,i=0){let r=e.get(t),s;return r===void 0?(s=new rd(n),e.set(t,[s])):i>=r.length?(s=new rd(n),r.push(s)):s=r[i],s},dispose:function(){e=new WeakMap}}}function hm(n,e,t){let i=new ui,r=new ue,s=new ue,a=new Ke,l=new Ba({depthPacking:xu}),c=new ka,o={},h=t.maxTextureSize,d={[Ni]:zt,[zt]:Ni,[tt]:tt},u=new Tt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ue},radius:{value:4}},vertexShader:`void main() {
	gl_Position = vec4( position, 1.0 );
}`,fragmentShader:`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`}),p=u.clone();p.defines.HORIZONTAL_PASS=1;let f=new Ye;f.setAttribute("position",new Ct(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let v=new Je(f,u),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Pl;let g=this.type;function x(S,R){let L=e.update(v);u.defines.VSM_SAMPLES!==S.blurSamples&&(u.defines.VSM_SAMPLES=S.blurSamples,p.defines.VSM_SAMPLES=S.blurSamples,u.needsUpdate=!0,p.needsUpdate=!0),S.mapPass===null&&(S.mapPass=new Tn(r.x,r.y)),u.uniforms.shadow_pass.value=S.map.texture,u.uniforms.resolution.value=S.mapSize,u.uniforms.radius.value=S.radius,n.setRenderTarget(S.mapPass),n.clear(),n.renderBufferDirect(R,null,L,u,v,null),p.uniforms.shadow_pass.value=S.mapPass.texture,p.uniforms.resolution.value=S.mapSize,p.uniforms.radius.value=S.radius,n.setRenderTarget(S.map),n.clear(),n.renderBufferDirect(R,null,L,p,v,null)}function y(S,R,L,I){let H=null,J=L.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(J!==void 0)H=J;else if(H=L.isPointLight===!0?c:l,n.localClippingEnabled&&R.clipShadows===!0&&Array.isArray(R.clippingPlanes)&&R.clippingPlanes.length!==0||R.displacementMap&&R.displacementScale!==0||R.alphaMap&&R.alphaTest>0||R.map&&R.alphaTest>0||R.alphaToCoverage===!0){let G=H.uuid,te=R.uuid,O=o[G];O===void 0&&(O={},o[G]=O);let U=O[te];U===void 0&&(U=H.clone(),O[te]=U,R.addEventListener("dispose",A)),H=U}return H.visible=R.visible,H.wireframe=R.wireframe,H.side=I===An?R.shadowSide!==null?R.shadowSide:R.side:R.shadowSide!==null?R.shadowSide:d[R.side],H.alphaMap=R.alphaMap,H.alphaTest=R.alphaToCoverage===!0?.5:R.alphaTest,H.map=R.map,H.clipShadows=R.clipShadows,H.clippingPlanes=R.clippingPlanes,H.clipIntersection=R.clipIntersection,H.displacementMap=R.displacementMap,H.displacementScale=R.displacementScale,H.displacementBias=R.displacementBias,H.wireframeLinewidth=R.wireframeLinewidth,H.linewidth=R.linewidth,L.isPointLight===!0&&H.isMeshDistanceMaterial===!0&&(n.properties.get(H).light=L),H}function M(S,R,L,I,H){if(S.visible===!1)return;if(S.layers.test(R.layers)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&H===An)&&(!S.frustumCulled||i.intersectsObject(S))){S.modelViewMatrix.multiplyMatrices(L.matrixWorldInverse,S.matrixWorld);let G=e.update(S),te=S.material;if(Array.isArray(te)){let O=G.groups;for(let U=0,B=O.length;U<B;U++){let Y=O[U],K=te[Y.materialIndex];if(K&&K.visible){let ne=y(S,K,I,H);S.onBeforeShadow(n,S,R,L,G,ne,Y),n.renderBufferDirect(L,null,G,ne,S,Y),S.onAfterShadow(n,S,R,L,G,ne,Y)}}}else if(te.visible){let O=y(S,te,I,H);S.onBeforeShadow(n,S,R,L,G,O,null),n.renderBufferDirect(L,null,G,O,S,null),S.onAfterShadow(n,S,R,L,G,O,null)}}let J=S.children;for(let G=0,te=J.length;G<te;G++)M(J[G],R,L,I,H)}function A(S){S.target.removeEventListener("dispose",A);for(let R in o){let L=o[R],I=S.target.uuid;I in L&&(L[I].dispose(),delete L[I])}}this.render=function(S,R,L){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||S.length===0)return;let I=n.getRenderTarget(),H=n.getActiveCubeFace(),J=n.getActiveMipmapLevel(),G=n.state;G.setBlending(mi),G.buffers.depth.getReversed()===!0?G.buffers.color.setClear(0,0,0,0):G.buffers.color.setClear(1,1,1,1),G.buffers.depth.setTest(!0),G.setScissorTest(!1);let te=g!==An&&this.type===An,O=g===An&&this.type!==An;for(let U=0,B=S.length;U<B;U++){let Y=S[U],K=Y.shadow;if(K===void 0){console.warn("THREE.WebGLShadowMap:",Y,"has no shadow.");continue}if(K.autoUpdate===!1&&K.needsUpdate===!1)continue;r.copy(K.mapSize);let ne=K.getFrameExtents();if(r.multiply(ne),s.copy(K.mapSize),(r.x>h||r.y>h)&&(r.x>h&&(s.x=Math.floor(h/ne.x),r.x=s.x*ne.x,K.mapSize.x=s.x),r.y>h&&(s.y=Math.floor(h/ne.y),r.y=s.y*ne.y,K.mapSize.y=s.y)),K.map===null||te===!0||O===!0){let ce=this.type!==An?{minFilter:bn,magFilter:bn}:{};K.map!==null&&K.map.dispose(),K.map=new Tn(r.x,r.y,ce),K.map.texture.name=Y.name+".shadowMap",K.camera.updateProjectionMatrix()}n.setRenderTarget(K.map),n.clear();let oe=K.getViewportCount();for(let ce=0;ce<oe;ce++){let q=K.getViewport(ce);a.set(s.x*q.x,s.y*q.y,s.x*q.z,s.y*q.w),G.viewport(a),K.updateMatrices(Y,ce),i=K.getFrustum(),M(R,L,K.camera,Y,this.type)}K.isPointLightShadow!==!0&&this.type===An&&x(K,L),K.needsUpdate=!1}g=this.type,m.needsUpdate=!1,n.setRenderTarget(I,H,J)}}var um={[Ka]:$a,[Qa]:no,[eo]:io,[xs]:to,[$a]:Ka,[no]:Qa,[io]:eo,[to]:xs};function dm(n,e){let t=new function(){let _=!1,b=new Ke,C=null,E=new Ke(0,0,0,0);return{setMask:function(z){C===z||_||(n.colorMask(z,z,z,z),C=z)},setLocked:function(z){_=z},setClear:function(z,F,k,j,re){re===!0&&(z*=j,F*=j,k*=j),b.set(z,F,k,j),E.equals(b)===!1&&(n.clearColor(z,F,k,j),E.copy(b))},reset:function(){_=!1,C=null,E.set(-1,0,0,0)}}},i=new function(){let _=!1,b=!1,C=null,E=null,z=null;return{setReversed:function(F){if(b!==F){let k=e.get("EXT_clip_control");F?k.clipControlEXT(k.LOWER_LEFT_EXT,k.ZERO_TO_ONE_EXT):k.clipControlEXT(k.LOWER_LEFT_EXT,k.NEGATIVE_ONE_TO_ONE_EXT),b=F;let j=z;z=null,this.setClear(j)}},getReversed:function(){return b},setTest:function(F){F?Z(n.DEPTH_TEST):$(n.DEPTH_TEST)},setMask:function(F){C===F||_||(n.depthMask(F),C=F)},setFunc:function(F){if(b&&(F=um[F]),E!==F){switch(F){case Ka:n.depthFunc(n.NEVER);break;case $a:n.depthFunc(n.ALWAYS);break;case Qa:n.depthFunc(n.LESS);break;case xs:n.depthFunc(n.LEQUAL);break;case eo:n.depthFunc(n.EQUAL);break;case to:n.depthFunc(n.GEQUAL);break;case no:n.depthFunc(n.GREATER);break;case io:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}E=F}},setLocked:function(F){_=F},setClear:function(F){z!==F&&(b&&(F=1-F),n.clearDepth(F),z=F)},reset:function(){_=!1,C=null,E=null,z=null,b=!1}}},r=new function(){let _=!1,b=null,C=null,E=null,z=null,F=null,k=null,j=null,re=null;return{setTest:function(Q){_||(Q?Z(n.STENCIL_TEST):$(n.STENCIL_TEST))},setMask:function(Q){b===Q||_||(n.stencilMask(Q),b=Q)},setFunc:function(Q,he,me){C===Q&&E===he&&z===me||(n.stencilFunc(Q,he,me),C=Q,E=he,z=me)},setOp:function(Q,he,me){F===Q&&k===he&&j===me||(n.stencilOp(Q,he,me),F=Q,k=he,j=me)},setLocked:function(Q){_=Q},setClear:function(Q){re!==Q&&(n.clearStencil(Q),re=Q)},reset:function(){_=!1,b=null,C=null,E=null,z=null,F=null,k=null,j=null,re=null}}},s=new WeakMap,a=new WeakMap,l={},c={},o=new WeakMap,h=[],d=null,u=!1,p=null,f=null,v=null,m=null,g=null,x=null,y=null,M=new Ce(0,0,0),A=0,S=!1,R=null,L=null,I=null,H=null,J=null,G=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),te=!1,O=0,U=n.getParameter(n.VERSION);U.indexOf("WebGL")!==-1?(O=parseFloat(/^WebGL (\d)/.exec(U)[1]),te=O>=1):U.indexOf("OpenGL ES")!==-1&&(O=parseFloat(/^OpenGL ES (\d)/.exec(U)[1]),te=O>=2);let B=null,Y={},K=n.getParameter(n.SCISSOR_BOX),ne=n.getParameter(n.VIEWPORT),oe=new Ke().fromArray(K),ce=new Ke().fromArray(ne);function q(_,b,C,E){let z=new Uint8Array(4),F=n.createTexture();n.bindTexture(_,F),n.texParameteri(_,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(_,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let k=0;k<C;k++)_===n.TEXTURE_3D||_===n.TEXTURE_2D_ARRAY?n.texImage3D(b,0,n.RGBA,1,1,E,0,n.RGBA,n.UNSIGNED_BYTE,z):n.texImage2D(b+k,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,z);return F}let W={};function Z(_){l[_]!==!0&&(n.enable(_),l[_]=!0)}function $(_){l[_]!==!1&&(n.disable(_),l[_]=!1)}W[n.TEXTURE_2D]=q(n.TEXTURE_2D,n.TEXTURE_2D,1),W[n.TEXTURE_CUBE_MAP]=q(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),W[n.TEXTURE_2D_ARRAY]=q(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),W[n.TEXTURE_3D]=q(n.TEXTURE_3D,n.TEXTURE_3D,1,1),t.setClear(0,0,0,1),i.setClear(1),r.setClear(0),Z(n.DEPTH_TEST),i.setFunc(xs),P(!1),V(Rl),Z(n.CULL_FACE),w(mi);let ae={[yr]:n.FUNC_ADD,[kh]:n.FUNC_SUBTRACT,[zh]:n.FUNC_REVERSE_SUBTRACT};ae[Gh]=n.MIN,ae[Vh]=n.MAX;let pe={[Hh]:n.ZERO,[Wh]:n.ONE,[jh]:n.SRC_COLOR,[qh]:n.SRC_ALPHA,[Qh]:n.SRC_ALPHA_SATURATE,[Kh]:n.DST_COLOR,[Zh]:n.DST_ALPHA,[Xh]:n.ONE_MINUS_SRC_COLOR,[Yh]:n.ONE_MINUS_SRC_ALPHA,[$h]:n.ONE_MINUS_DST_COLOR,[Jh]:n.ONE_MINUS_DST_ALPHA,[eu]:n.CONSTANT_COLOR,[tu]:n.ONE_MINUS_CONSTANT_COLOR,[nu]:n.CONSTANT_ALPHA,[iu]:n.ONE_MINUS_CONSTANT_ALPHA};function w(_,b,C,E,z,F,k,j,re,Q){if(_!==mi){if(u===!1&&(Z(n.BLEND),u=!0),_===Bh)z=z||b,F=F||C,k=k||E,b===f&&z===g||(n.blendEquationSeparate(ae[b],ae[z]),f=b,g=z),C===v&&E===m&&F===x&&k===y||(n.blendFuncSeparate(pe[C],pe[E],pe[F],pe[k]),v=C,m=E,x=F,y=k),j.equals(M)!==!1&&re===A||(n.blendColor(j.r,j.g,j.b,re),M.copy(j),A=re),p=_,S=!1;else if(_!==p||Q!==S){if(f===yr&&g===yr||(n.blendEquation(n.FUNC_ADD),f=yr,g=yr),Q)switch(_){case Fi:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Qt:n.blendFunc(n.ONE,n.ONE);break;case Il:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Ll:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",_)}else switch(_){case Fi:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Qt:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case Il:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Ll:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",_)}v=null,m=null,x=null,y=null,M.set(0,0,0),A=0,p=_,S=Q}}else u===!0&&($(n.BLEND),u=!1)}function P(_){R!==_&&(_?n.frontFace(n.CW):n.frontFace(n.CCW),R=_)}function V(_){_!==Nh?(Z(n.CULL_FACE),_!==L&&(_===Rl?n.cullFace(n.BACK):_===Fh?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):$(n.CULL_FACE),L=_}function T(_,b,C){_?(Z(n.POLYGON_OFFSET_FILL),H===b&&J===C||(n.polygonOffset(b,C),H=b,J=C)):$(n.POLYGON_OFFSET_FILL)}return{buffers:{color:t,depth:i,stencil:r},enable:Z,disable:$,bindFramebuffer:function(_,b){return c[_]!==b&&(n.bindFramebuffer(_,b),c[_]=b,_===n.DRAW_FRAMEBUFFER&&(c[n.FRAMEBUFFER]=b),_===n.FRAMEBUFFER&&(c[n.DRAW_FRAMEBUFFER]=b),!0)},drawBuffers:function(_,b){let C=h,E=!1;if(_){C=o.get(b),C===void 0&&(C=[],o.set(b,C));let z=_.textures;if(C.length!==z.length||C[0]!==n.COLOR_ATTACHMENT0){for(let F=0,k=z.length;F<k;F++)C[F]=n.COLOR_ATTACHMENT0+F;C.length=z.length,E=!0}}else C[0]!==n.BACK&&(C[0]=n.BACK,E=!0);E&&n.drawBuffers(C)},useProgram:function(_){return d!==_&&(n.useProgram(_),d=_,!0)},setBlending:w,setMaterial:function(_,b){_.side===tt?$(n.CULL_FACE):Z(n.CULL_FACE);let C=_.side===zt;b&&(C=!C),P(C),_.blending===Fi&&_.transparent===!1?w(mi):w(_.blending,_.blendEquation,_.blendSrc,_.blendDst,_.blendEquationAlpha,_.blendSrcAlpha,_.blendDstAlpha,_.blendColor,_.blendAlpha,_.premultipliedAlpha),i.setFunc(_.depthFunc),i.setTest(_.depthTest),i.setMask(_.depthWrite),t.setMask(_.colorWrite);let E=_.stencilWrite;r.setTest(E),E&&(r.setMask(_.stencilWriteMask),r.setFunc(_.stencilFunc,_.stencilRef,_.stencilFuncMask),r.setOp(_.stencilFail,_.stencilZFail,_.stencilZPass)),T(_.polygonOffset,_.polygonOffsetFactor,_.polygonOffsetUnits),_.alphaToCoverage===!0?Z(n.SAMPLE_ALPHA_TO_COVERAGE):$(n.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:P,setCullFace:V,setLineWidth:function(_){_!==I&&(te&&n.lineWidth(_),I=_)},setPolygonOffset:T,setScissorTest:function(_){_?Z(n.SCISSOR_TEST):$(n.SCISSOR_TEST)},activeTexture:function(_){_===void 0&&(_=n.TEXTURE0+G-1),B!==_&&(n.activeTexture(_),B=_)},bindTexture:function(_,b,C){C===void 0&&(C=B===null?n.TEXTURE0+G-1:B);let E=Y[C];E===void 0&&(E={type:void 0,texture:void 0},Y[C]=E),E.type===_&&E.texture===b||(B!==C&&(n.activeTexture(C),B=C),n.bindTexture(_,b||W[_]),E.type=_,E.texture=b)},unbindTexture:function(){let _=Y[B];_!==void 0&&_.type!==void 0&&(n.bindTexture(_.type,null),_.type=void 0,_.texture=void 0)},compressedTexImage2D:function(){try{n.compressedTexImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexImage3D:function(){try{n.compressedTexImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texImage2D:function(){try{n.texImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texImage3D:function(){try{n.texImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},updateUBOMapping:function(_,b){let C=a.get(b);C===void 0&&(C=new WeakMap,a.set(b,C));let E=C.get(_);E===void 0&&(E=n.getUniformBlockIndex(b,_.name),C.set(_,E))},uniformBlockBinding:function(_,b){let C=a.get(b).get(_);s.get(b)!==C&&(n.uniformBlockBinding(b,C,_.__bindingPointIndex),s.set(b,C))},texStorage2D:function(){try{n.texStorage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texStorage3D:function(){try{n.texStorage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texSubImage2D:function(){try{n.texSubImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texSubImage3D:function(){try{n.texSubImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexSubImage2D:function(){try{n.compressedTexSubImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexSubImage3D:function(){try{n.compressedTexSubImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},scissor:function(_){oe.equals(_)===!1&&(n.scissor(_.x,_.y,_.z,_.w),oe.copy(_))},viewport:function(_){ce.equals(_)===!1&&(n.viewport(_.x,_.y,_.z,_.w),ce.copy(_))},reset:function(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),i.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),l={},B=null,Y={},c={},o=new WeakMap,h=[],d=null,u=!1,p=null,f=null,v=null,m=null,g=null,x=null,y=null,M=new Ce(0,0,0),A=0,S=!1,R=null,L=null,I=null,H=null,J=null,oe.set(0,0,n.canvas.width,n.canvas.height),ce.set(0,0,n.canvas.width,n.canvas.height),t.reset(),i.reset(),r.reset()}}}function pm(n,e,t,i,r,s,a){let l=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator<"u"&&/OculusBrowser/g.test(navigator.userAgent),o=new ue,h=new WeakMap,d,u=new WeakMap,p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(w,P){return p?new OffscreenCanvas(w,P):Jr("canvas")}function v(w,P,V){let T=1,_=pe(w);if((_.width>V||_.height>V)&&(T=V/Math.max(_.width,_.height)),T<1){if(typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&w instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&w instanceof ImageBitmap||typeof VideoFrame<"u"&&w instanceof VideoFrame){let b=Math.floor(T*_.width),C=Math.floor(T*_.height);d===void 0&&(d=f(b,C));let E=P?f(b,C):d;return E.width=b,E.height=C,E.getContext("2d").drawImage(w,0,0,b,C),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+_.width+"x"+_.height+") to ("+b+"x"+C+")."),E}return"data"in w&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+_.width+"x"+_.height+")."),w}return w}function m(w){return w.generateMipmaps}function g(w){n.generateMipmap(w)}function x(w){return w.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:w.isWebGL3DRenderTarget?n.TEXTURE_3D:w.isWebGLArrayRenderTarget||w.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function y(w,P,V,T,_=!1){if(w!==null){if(n[w]!==void 0)return n[w];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+w+"'")}let b=P;if(P===n.RED&&(V===n.FLOAT&&(b=n.R32F),V===n.HALF_FLOAT&&(b=n.R16F),V===n.UNSIGNED_BYTE&&(b=n.R8)),P===n.RED_INTEGER&&(V===n.UNSIGNED_BYTE&&(b=n.R8UI),V===n.UNSIGNED_SHORT&&(b=n.R16UI),V===n.UNSIGNED_INT&&(b=n.R32UI),V===n.BYTE&&(b=n.R8I),V===n.SHORT&&(b=n.R16I),V===n.INT&&(b=n.R32I)),P===n.RG&&(V===n.FLOAT&&(b=n.RG32F),V===n.HALF_FLOAT&&(b=n.RG16F),V===n.UNSIGNED_BYTE&&(b=n.RG8)),P===n.RG_INTEGER&&(V===n.UNSIGNED_BYTE&&(b=n.RG8UI),V===n.UNSIGNED_SHORT&&(b=n.RG16UI),V===n.UNSIGNED_INT&&(b=n.RG32UI),V===n.BYTE&&(b=n.RG8I),V===n.SHORT&&(b=n.RG16I),V===n.INT&&(b=n.RG32I)),P===n.RGB_INTEGER&&(V===n.UNSIGNED_BYTE&&(b=n.RGB8UI),V===n.UNSIGNED_SHORT&&(b=n.RGB16UI),V===n.UNSIGNED_INT&&(b=n.RGB32UI),V===n.BYTE&&(b=n.RGB8I),V===n.SHORT&&(b=n.RGB16I),V===n.INT&&(b=n.RGB32I)),P===n.RGBA_INTEGER&&(V===n.UNSIGNED_BYTE&&(b=n.RGBA8UI),V===n.UNSIGNED_SHORT&&(b=n.RGBA16UI),V===n.UNSIGNED_INT&&(b=n.RGBA32UI),V===n.BYTE&&(b=n.RGBA8I),V===n.SHORT&&(b=n.RGBA16I),V===n.INT&&(b=n.RGBA32I)),P===n.RGB&&(V===n.UNSIGNED_INT_5_9_9_9_REV&&(b=n.RGB9_E5),V===n.UNSIGNED_INT_10F_11F_11F_REV&&(b=n.R11F_G11F_B10F)),P===n.RGBA){let C=_?Yr:Ze.getTransfer(T);V===n.FLOAT&&(b=n.RGBA32F),V===n.HALF_FLOAT&&(b=n.RGBA16F),V===n.UNSIGNED_BYTE&&(b=C===$e?n.SRGB8_ALPHA8:n.RGBA8),V===n.UNSIGNED_SHORT_4_4_4_4&&(b=n.RGBA4),V===n.UNSIGNED_SHORT_5_5_5_1&&(b=n.RGB5_A1)}return b!==n.R16F&&b!==n.R32F&&b!==n.RG16F&&b!==n.RG32F&&b!==n.RGBA16F&&b!==n.RGBA32F||e.get("EXT_color_buffer_float"),b}function M(w,P){let V;return w?P===null||P===ki||P===Tr?V=n.DEPTH24_STENCIL8:P===Rn?V=n.DEPTH32F_STENCIL8:P===br&&(V=n.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):P===null||P===ki||P===Tr?V=n.DEPTH_COMPONENT24:P===Rn?V=n.DEPTH_COMPONENT32F:P===br&&(V=n.DEPTH_COMPONENT16),V}function A(w,P){return m(w)===!0||w.isFramebufferTexture&&w.minFilter!==bn&&w.minFilter!==Sn?Math.log2(Math.max(P.width,P.height))+1:w.mipmaps!==void 0&&w.mipmaps.length>0?w.mipmaps.length:w.isCompressedTexture&&Array.isArray(w.image)?P.mipmaps.length:1}function S(w){let P=w.target;P.removeEventListener("dispose",S),(function(V){let T=i.get(V);if(T.__webglInit===void 0)return;let _=V.source,b=u.get(_);if(b){let C=b[T.__cacheKey];C.usedTimes--,C.usedTimes===0&&L(V),Object.keys(b).length===0&&u.delete(_)}i.remove(V)})(P),P.isVideoTexture&&h.delete(P)}function R(w){let P=w.target;P.removeEventListener("dispose",R),(function(V){let T=i.get(V);if(V.depthTexture&&(V.depthTexture.dispose(),i.remove(V.depthTexture)),V.isWebGLCubeRenderTarget)for(let b=0;b<6;b++){if(Array.isArray(T.__webglFramebuffer[b]))for(let C=0;C<T.__webglFramebuffer[b].length;C++)n.deleteFramebuffer(T.__webglFramebuffer[b][C]);else n.deleteFramebuffer(T.__webglFramebuffer[b]);T.__webglDepthbuffer&&n.deleteRenderbuffer(T.__webglDepthbuffer[b])}else{if(Array.isArray(T.__webglFramebuffer))for(let b=0;b<T.__webglFramebuffer.length;b++)n.deleteFramebuffer(T.__webglFramebuffer[b]);else n.deleteFramebuffer(T.__webglFramebuffer);if(T.__webglDepthbuffer&&n.deleteRenderbuffer(T.__webglDepthbuffer),T.__webglMultisampledFramebuffer&&n.deleteFramebuffer(T.__webglMultisampledFramebuffer),T.__webglColorRenderbuffer)for(let b=0;b<T.__webglColorRenderbuffer.length;b++)T.__webglColorRenderbuffer[b]&&n.deleteRenderbuffer(T.__webglColorRenderbuffer[b]);T.__webglDepthRenderbuffer&&n.deleteRenderbuffer(T.__webglDepthRenderbuffer)}let _=V.textures;for(let b=0,C=_.length;b<C;b++){let E=i.get(_[b]);E.__webglTexture&&(n.deleteTexture(E.__webglTexture),a.memory.textures--),i.remove(_[b])}i.remove(V)})(P)}function L(w){let P=i.get(w);n.deleteTexture(P.__webglTexture);let V=w.source;delete u.get(V)[P.__cacheKey],a.memory.textures--}let I=0;function H(w,P){let V=i.get(w);if(w.isVideoTexture&&(function(T){let _=a.render.frame;h.get(T)!==_&&(h.set(T,_),T.update())})(w),w.isRenderTargetTexture===!1&&w.isExternalTexture!==!0&&w.version>0&&V.__version!==w.version){let T=w.image;if(T===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else{if(T.complete!==!1)return void Y(V,w,P);console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete")}}else w.isExternalTexture&&(V.__webglTexture=w.sourceTexture?w.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,V.__webglTexture,n.TEXTURE0+P)}let J={[ha]:n.REPEAT,[or]:n.CLAMP_TO_EDGE,[ua]:n.MIRRORED_REPEAT},G={[bn]:n.NEAREST,[fu]:n.NEAREST_MIPMAP_NEAREST,[ys]:n.NEAREST_MIPMAP_LINEAR,[Sn]:n.LINEAR,[ao]:n.LINEAR_MIPMAP_NEAREST,[Bi]:n.LINEAR_MIPMAP_LINEAR},te={[Mu]:n.NEVER,[Au]:n.ALWAYS,[bu]:n.LESS,[mc]:n.LEQUAL,[Su]:n.EQUAL,[Eu]:n.GEQUAL,[Tu]:n.GREATER,[wu]:n.NOTEQUAL};function O(w,P){if(P.type!==Rn||e.has("OES_texture_float_linear")!==!1||P.magFilter!==Sn&&P.magFilter!==ao&&P.magFilter!==ys&&P.magFilter!==Bi&&P.minFilter!==Sn&&P.minFilter!==ao&&P.minFilter!==ys&&P.minFilter!==Bi||console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(w,n.TEXTURE_WRAP_S,J[P.wrapS]),n.texParameteri(w,n.TEXTURE_WRAP_T,J[P.wrapT]),w!==n.TEXTURE_3D&&w!==n.TEXTURE_2D_ARRAY||n.texParameteri(w,n.TEXTURE_WRAP_R,J[P.wrapR]),n.texParameteri(w,n.TEXTURE_MAG_FILTER,G[P.magFilter]),n.texParameteri(w,n.TEXTURE_MIN_FILTER,G[P.minFilter]),P.compareFunction&&(n.texParameteri(w,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(w,n.TEXTURE_COMPARE_FUNC,te[P.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(P.magFilter===bn||P.minFilter!==ys&&P.minFilter!==Bi||P.type===Rn&&e.has("OES_texture_float_linear")===!1)return;if(P.anisotropy>1||i.get(P).__currentAnisotropy){let V=e.get("EXT_texture_filter_anisotropic");n.texParameterf(w,V.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(P.anisotropy,r.getMaxAnisotropy())),i.get(P).__currentAnisotropy=P.anisotropy}}}function U(w,P){let V=!1;w.__webglInit===void 0&&(w.__webglInit=!0,P.addEventListener("dispose",S));let T=P.source,_=u.get(T);_===void 0&&(_={},u.set(T,_));let b=(function(C){let E=[];return E.push(C.wrapS),E.push(C.wrapT),E.push(C.wrapR||0),E.push(C.magFilter),E.push(C.minFilter),E.push(C.anisotropy),E.push(C.internalFormat),E.push(C.format),E.push(C.type),E.push(C.generateMipmaps),E.push(C.premultiplyAlpha),E.push(C.flipY),E.push(C.unpackAlignment),E.push(C.colorSpace),E.join()})(P);if(b!==w.__cacheKey){_[b]===void 0&&(_[b]={texture:n.createTexture(),usedTimes:0},a.memory.textures++,V=!0),_[b].usedTimes++;let C=_[w.__cacheKey];C!==void 0&&(_[w.__cacheKey].usedTimes--,C.usedTimes===0&&L(P)),w.__cacheKey=b,w.__webglTexture=_[b].texture}return V}function B(w,P,V){return Math.floor(Math.floor(w/V)/P)}function Y(w,P,V){let T=n.TEXTURE_2D;(P.isDataArrayTexture||P.isCompressedArrayTexture)&&(T=n.TEXTURE_2D_ARRAY),P.isData3DTexture&&(T=n.TEXTURE_3D);let _=U(w,P),b=P.source;t.bindTexture(T,w.__webglTexture,n.TEXTURE0+V);let C=i.get(b);if(b.version!==C.__version||_===!0){t.activeTexture(n.TEXTURE0+V);let E=Ze.getPrimaries(Ze.workingColorSpace),z=P.colorSpace===zi?null:Ze.getPrimaries(P.colorSpace),F=P.colorSpace===zi||E===z?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,P.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,P.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,P.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,F);let k=v(P.image,!1,r.maxTextureSize);k=ae(P,k);let j=s.convert(P.format,P.colorSpace),re=s.convert(P.type),Q,he=y(P.internalFormat,j,re,P.colorSpace,P.isVideoTexture);O(T,P);let me=P.mipmaps,ge=P.isVideoTexture!==!0,xe=C.__version===void 0||_===!0,Ae=b.dataReady,we=A(P,k);if(P.isDepthTexture)he=M(P.format===bs,P.type),xe&&(ge?t.texStorage2D(n.TEXTURE_2D,1,he,k.width,k.height):t.texImage2D(n.TEXTURE_2D,0,he,k.width,k.height,0,j,re,null));else if(P.isDataTexture)if(me.length>0){ge&&xe&&t.texStorage2D(n.TEXTURE_2D,we,he,me[0].width,me[0].height);for(let fe=0,be=me.length;fe<be;fe++)Q=me[fe],ge?Ae&&t.texSubImage2D(n.TEXTURE_2D,fe,0,0,Q.width,Q.height,j,re,Q.data):t.texImage2D(n.TEXTURE_2D,fe,he,Q.width,Q.height,0,j,re,Q.data);P.generateMipmaps=!1}else ge?(xe&&t.texStorage2D(n.TEXTURE_2D,we,he,k.width,k.height),Ae&&(function(fe,be,Ee,Qe){let ye=fe.updateRanges;if(ye.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,be.width,be.height,Ee,Qe,be.data);else{ye.sort((X,Mt)=>X.start-Mt.start);let je=0;for(let X=1;X<ye.length;X++){let Mt=ye[je],Pt=ye[X],at=Mt.start+Mt.count,Mi=B(Pt.start,be.width,4),bi=B(Mt.start,be.width,4);Pt.start<=at+1&&Mi===bi&&B(Pt.start+Pt.count-1,be.width,4)===Mi?Mt.count=Math.max(Mt.count,Pt.start+Pt.count-Mt.start):(++je,ye[je]=Pt)}ye.length=je+1;let ze=n.getParameter(n.UNPACK_ROW_LENGTH),on=n.getParameter(n.UNPACK_SKIP_PIXELS),Nn=n.getParameter(n.UNPACK_SKIP_ROWS);n.pixelStorei(n.UNPACK_ROW_LENGTH,be.width);for(let X=0,Mt=ye.length;X<Mt;X++){let Pt=ye[X],at=Math.floor(Pt.start/4),Mi=Math.ceil(Pt.count/4),bi=at%be.width,Fr=Math.floor(at/be.width),Ls=Mi;n.pixelStorei(n.UNPACK_SKIP_PIXELS,bi),n.pixelStorei(n.UNPACK_SKIP_ROWS,Fr),t.texSubImage2D(n.TEXTURE_2D,0,bi,Fr,Ls,1,Ee,Qe,be.data)}fe.clearUpdateRanges(),n.pixelStorei(n.UNPACK_ROW_LENGTH,ze),n.pixelStorei(n.UNPACK_SKIP_PIXELS,on),n.pixelStorei(n.UNPACK_SKIP_ROWS,Nn)}})(P,k,j,re)):t.texImage2D(n.TEXTURE_2D,0,he,k.width,k.height,0,j,re,k.data);else if(P.isCompressedTexture)if(P.isCompressedArrayTexture){ge&&xe&&t.texStorage3D(n.TEXTURE_2D_ARRAY,we,he,me[0].width,me[0].height,k.depth);for(let fe=0,be=me.length;fe<be;fe++)if(Q=me[fe],P.format!==fn)if(j!==null)if(ge){if(Ae)if(P.layerUpdates.size>0){let Ee=Mc(Q.width,Q.height,P.format,P.type);for(let Qe of P.layerUpdates){let ye=Q.data.subarray(Qe*Ee/Q.data.BYTES_PER_ELEMENT,(Qe+1)*Ee/Q.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,fe,0,0,Qe,Q.width,Q.height,1,j,ye)}P.clearLayerUpdates()}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,fe,0,0,0,Q.width,Q.height,k.depth,j,Q.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,fe,he,Q.width,Q.height,k.depth,0,Q.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ge?Ae&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,fe,0,0,0,Q.width,Q.height,k.depth,j,re,Q.data):t.texImage3D(n.TEXTURE_2D_ARRAY,fe,he,Q.width,Q.height,k.depth,0,j,re,Q.data)}else{ge&&xe&&t.texStorage2D(n.TEXTURE_2D,we,he,me[0].width,me[0].height);for(let fe=0,be=me.length;fe<be;fe++)Q=me[fe],P.format!==fn?j!==null?ge?Ae&&t.compressedTexSubImage2D(n.TEXTURE_2D,fe,0,0,Q.width,Q.height,j,Q.data):t.compressedTexImage2D(n.TEXTURE_2D,fe,he,Q.width,Q.height,0,Q.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ge?Ae&&t.texSubImage2D(n.TEXTURE_2D,fe,0,0,Q.width,Q.height,j,re,Q.data):t.texImage2D(n.TEXTURE_2D,fe,he,Q.width,Q.height,0,j,re,Q.data)}else if(P.isDataArrayTexture)if(ge){if(xe&&t.texStorage3D(n.TEXTURE_2D_ARRAY,we,he,k.width,k.height,k.depth),Ae)if(P.layerUpdates.size>0){let fe=Mc(k.width,k.height,P.format,P.type);for(let be of P.layerUpdates){let Ee=k.data.subarray(be*fe/k.data.BYTES_PER_ELEMENT,(be+1)*fe/k.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,be,k.width,k.height,1,j,re,Ee)}P.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,k.width,k.height,k.depth,j,re,k.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,he,k.width,k.height,k.depth,0,j,re,k.data);else if(P.isData3DTexture)ge?(xe&&t.texStorage3D(n.TEXTURE_3D,we,he,k.width,k.height,k.depth),Ae&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,k.width,k.height,k.depth,j,re,k.data)):t.texImage3D(n.TEXTURE_3D,0,he,k.width,k.height,k.depth,0,j,re,k.data);else if(P.isFramebufferTexture){if(xe)if(ge)t.texStorage2D(n.TEXTURE_2D,we,he,k.width,k.height);else{let fe=k.width,be=k.height;for(let Ee=0;Ee<we;Ee++)t.texImage2D(n.TEXTURE_2D,Ee,he,fe,be,0,j,re,null),fe>>=1,be>>=1}}else if(me.length>0){if(ge&&xe){let fe=pe(me[0]);t.texStorage2D(n.TEXTURE_2D,we,he,fe.width,fe.height)}for(let fe=0,be=me.length;fe<be;fe++)Q=me[fe],ge?Ae&&t.texSubImage2D(n.TEXTURE_2D,fe,0,0,j,re,Q):t.texImage2D(n.TEXTURE_2D,fe,he,j,re,Q);P.generateMipmaps=!1}else if(ge){if(xe){let fe=pe(k);t.texStorage2D(n.TEXTURE_2D,we,he,fe.width,fe.height)}Ae&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,j,re,k)}else t.texImage2D(n.TEXTURE_2D,0,he,j,re,k);m(P)&&g(T),C.__version=b.version,P.onUpdate&&P.onUpdate(P)}w.__version=P.version}function K(w,P,V,T,_,b){let C=s.convert(V.format,V.colorSpace),E=s.convert(V.type),z=y(V.internalFormat,C,E,V.colorSpace),F=i.get(P),k=i.get(V);if(k.__renderTarget=P,!F.__hasExternalTextures){let j=Math.max(1,P.width>>b),re=Math.max(1,P.height>>b);_===n.TEXTURE_3D||_===n.TEXTURE_2D_ARRAY?t.texImage3D(_,b,z,j,re,P.depth,0,C,E,null):t.texImage2D(_,b,z,j,re,0,C,E,null)}t.bindFramebuffer(n.FRAMEBUFFER,w),$(P)?l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,T,_,k.__webglTexture,0,Z(P)):(_===n.TEXTURE_2D||_>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&_<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,T,_,k.__webglTexture,b),t.bindFramebuffer(n.FRAMEBUFFER,null)}function ne(w,P,V){if(n.bindRenderbuffer(n.RENDERBUFFER,w),P.depthBuffer){let T=P.depthTexture,_=T&&T.isDepthTexture?T.type:null,b=M(P.stencilBuffer,_),C=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,E=Z(P);$(P)?l.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,E,b,P.width,P.height):V?n.renderbufferStorageMultisample(n.RENDERBUFFER,E,b,P.width,P.height):n.renderbufferStorage(n.RENDERBUFFER,b,P.width,P.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,C,n.RENDERBUFFER,w)}else{let T=P.textures;for(let _=0;_<T.length;_++){let b=T[_],C=s.convert(b.format,b.colorSpace),E=s.convert(b.type),z=y(b.internalFormat,C,E,b.colorSpace),F=Z(P);V&&$(P)===!1?n.renderbufferStorageMultisample(n.RENDERBUFFER,F,z,P.width,P.height):$(P)?l.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,F,z,P.width,P.height):n.renderbufferStorage(n.RENDERBUFFER,z,P.width,P.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function oe(w,P){if(P&&P.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(n.FRAMEBUFFER,w),!P.depthTexture||!P.depthTexture.isDepthTexture)throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let V=i.get(P.depthTexture);V.__renderTarget=P,V.__webglTexture&&P.depthTexture.image.width===P.width&&P.depthTexture.image.height===P.height||(P.depthTexture.image.width=P.width,P.depthTexture.image.height=P.height,P.depthTexture.needsUpdate=!0),H(P.depthTexture,0);let T=V.__webglTexture,_=Z(P);if(P.depthTexture.format===Ms)$(P)?l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,T,0,_):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,T,0);else{if(P.depthTexture.format!==bs)throw new Error("Unknown depthTexture format");$(P)?l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,T,0,_):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,T,0)}}function ce(w){let P=i.get(w),V=w.isWebGLCubeRenderTarget===!0;if(P.__boundDepthTexture!==w.depthTexture){let T=w.depthTexture;if(P.__depthDisposeCallback&&P.__depthDisposeCallback(),T){let _=()=>{delete P.__boundDepthTexture,delete P.__depthDisposeCallback,T.removeEventListener("dispose",_)};T.addEventListener("dispose",_),P.__depthDisposeCallback=_}P.__boundDepthTexture=T}if(w.depthTexture&&!P.__autoAllocateDepthBuffer){if(V)throw new Error("target.depthTexture not supported in Cube render targets");let T=w.texture.mipmaps;T&&T.length>0?oe(P.__webglFramebuffer[0],w):oe(P.__webglFramebuffer,w)}else if(V){P.__webglDepthbuffer=[];for(let T=0;T<6;T++)if(t.bindFramebuffer(n.FRAMEBUFFER,P.__webglFramebuffer[T]),P.__webglDepthbuffer[T]===void 0)P.__webglDepthbuffer[T]=n.createRenderbuffer(),ne(P.__webglDepthbuffer[T],w,!1);else{let _=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,b=P.__webglDepthbuffer[T];n.bindRenderbuffer(n.RENDERBUFFER,b),n.framebufferRenderbuffer(n.FRAMEBUFFER,_,n.RENDERBUFFER,b)}}else{let T=w.texture.mipmaps;if(T&&T.length>0?t.bindFramebuffer(n.FRAMEBUFFER,P.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,P.__webglFramebuffer),P.__webglDepthbuffer===void 0)P.__webglDepthbuffer=n.createRenderbuffer(),ne(P.__webglDepthbuffer,w,!1);else{let _=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,b=P.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,b),n.framebufferRenderbuffer(n.FRAMEBUFFER,_,n.RENDERBUFFER,b)}}t.bindFramebuffer(n.FRAMEBUFFER,null)}let q=[],W=[];function Z(w){return Math.min(r.maxSamples,w.samples)}function $(w){let P=i.get(w);return w.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&P.__useRenderToTexture!==!1}function ae(w,P){let V=w.colorSpace,T=w.format,_=w.type;return w.isCompressedTexture===!0||w.isVideoTexture===!0||V!==Pi&&V!==zi&&(Ze.getTransfer(V)===$e?T===fn&&_===Cn||console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",V)),P}function pe(w){return typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement?(o.width=w.naturalWidth||w.width,o.height=w.naturalHeight||w.height):typeof VideoFrame<"u"&&w instanceof VideoFrame?(o.width=w.displayWidth,o.height=w.displayHeight):(o.width=w.width,o.height=w.height),o}this.allocateTextureUnit=function(){let w=I;return w>=r.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+w+" texture units while this GPU supports only "+r.maxTextures),I+=1,w},this.resetTextureUnits=function(){I=0},this.setTexture2D=H,this.setTexture2DArray=function(w,P){let V=i.get(w);w.isRenderTargetTexture===!1&&w.version>0&&V.__version!==w.version?Y(V,w,P):t.bindTexture(n.TEXTURE_2D_ARRAY,V.__webglTexture,n.TEXTURE0+P)},this.setTexture3D=function(w,P){let V=i.get(w);w.isRenderTargetTexture===!1&&w.version>0&&V.__version!==w.version?Y(V,w,P):t.bindTexture(n.TEXTURE_3D,V.__webglTexture,n.TEXTURE0+P)},this.setTextureCube=function(w,P){let V=i.get(w);w.version>0&&V.__version!==w.version?(function(T,_,b){if(_.image.length!==6)return;let C=U(T,_),E=_.source;t.bindTexture(n.TEXTURE_CUBE_MAP,T.__webglTexture,n.TEXTURE0+b);let z=i.get(E);if(E.version!==z.__version||C===!0){t.activeTexture(n.TEXTURE0+b);let F=Ze.getPrimaries(Ze.workingColorSpace),k=_.colorSpace===zi?null:Ze.getPrimaries(_.colorSpace),j=_.colorSpace===zi||F===k?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,_.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,_.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,j);let re=_.isCompressedTexture||_.image[0].isCompressedTexture,Q=_.image[0]&&_.image[0].isDataTexture,he=[];for(let ye=0;ye<6;ye++)he[ye]=re||Q?Q?_.image[ye].image:_.image[ye]:v(_.image[ye],!0,r.maxCubemapSize),he[ye]=ae(_,he[ye]);let me=he[0],ge=s.convert(_.format,_.colorSpace),xe=s.convert(_.type),Ae=y(_.internalFormat,ge,xe,_.colorSpace),we=_.isVideoTexture!==!0,fe=z.__version===void 0||C===!0,be=E.dataReady,Ee,Qe=A(_,me);if(O(n.TEXTURE_CUBE_MAP,_),re){we&&fe&&t.texStorage2D(n.TEXTURE_CUBE_MAP,Qe,Ae,me.width,me.height);for(let ye=0;ye<6;ye++){Ee=he[ye].mipmaps;for(let je=0;je<Ee.length;je++){let ze=Ee[je];_.format!==fn?ge!==null?we?be&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je,0,0,ze.width,ze.height,ge,ze.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je,Ae,ze.width,ze.height,0,ze.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):we?be&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je,0,0,ze.width,ze.height,ge,xe,ze.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je,Ae,ze.width,ze.height,0,ge,xe,ze.data)}}}else{if(Ee=_.mipmaps,we&&fe){Ee.length>0&&Qe++;let ye=pe(he[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,Qe,Ae,ye.width,ye.height)}for(let ye=0;ye<6;ye++)if(Q){we?be&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,0,0,he[ye].width,he[ye].height,ge,xe,he[ye].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,Ae,he[ye].width,he[ye].height,0,ge,xe,he[ye].data);for(let je=0;je<Ee.length;je++){let ze=Ee[je].image[ye].image;we?be&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je+1,0,0,ze.width,ze.height,ge,xe,ze.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je+1,Ae,ze.width,ze.height,0,ge,xe,ze.data)}}else{we?be&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,0,0,ge,xe,he[ye]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,0,Ae,ge,xe,he[ye]);for(let je=0;je<Ee.length;je++){let ze=Ee[je];we?be&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je+1,0,0,ge,xe,ze.image[ye]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ye,je+1,Ae,ge,xe,ze.image[ye])}}}m(_)&&g(n.TEXTURE_CUBE_MAP),z.__version=E.version,_.onUpdate&&_.onUpdate(_)}T.__version=_.version})(V,w,P):t.bindTexture(n.TEXTURE_CUBE_MAP,V.__webglTexture,n.TEXTURE0+P)},this.rebindTextures=function(w,P,V){let T=i.get(w);P!==void 0&&K(T.__webglFramebuffer,w,w.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),V!==void 0&&ce(w)},this.setupRenderTarget=function(w){let P=w.texture,V=i.get(w),T=i.get(P);w.addEventListener("dispose",R);let _=w.textures,b=w.isWebGLCubeRenderTarget===!0,C=_.length>1;if(C||(T.__webglTexture===void 0&&(T.__webglTexture=n.createTexture()),T.__version=P.version,a.memory.textures++),b){V.__webglFramebuffer=[];for(let E=0;E<6;E++)if(P.mipmaps&&P.mipmaps.length>0){V.__webglFramebuffer[E]=[];for(let z=0;z<P.mipmaps.length;z++)V.__webglFramebuffer[E][z]=n.createFramebuffer()}else V.__webglFramebuffer[E]=n.createFramebuffer()}else{if(P.mipmaps&&P.mipmaps.length>0){V.__webglFramebuffer=[];for(let E=0;E<P.mipmaps.length;E++)V.__webglFramebuffer[E]=n.createFramebuffer()}else V.__webglFramebuffer=n.createFramebuffer();if(C)for(let E=0,z=_.length;E<z;E++){let F=i.get(_[E]);F.__webglTexture===void 0&&(F.__webglTexture=n.createTexture(),a.memory.textures++)}if(w.samples>0&&$(w)===!1){V.__webglMultisampledFramebuffer=n.createFramebuffer(),V.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,V.__webglMultisampledFramebuffer);for(let E=0;E<_.length;E++){let z=_[E];V.__webglColorRenderbuffer[E]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,V.__webglColorRenderbuffer[E]);let F=s.convert(z.format,z.colorSpace),k=s.convert(z.type),j=y(z.internalFormat,F,k,z.colorSpace,w.isXRRenderTarget===!0),re=Z(w);n.renderbufferStorageMultisample(n.RENDERBUFFER,re,j,w.width,w.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+E,n.RENDERBUFFER,V.__webglColorRenderbuffer[E])}n.bindRenderbuffer(n.RENDERBUFFER,null),w.depthBuffer&&(V.__webglDepthRenderbuffer=n.createRenderbuffer(),ne(V.__webglDepthRenderbuffer,w,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(b){t.bindTexture(n.TEXTURE_CUBE_MAP,T.__webglTexture),O(n.TEXTURE_CUBE_MAP,P);for(let E=0;E<6;E++)if(P.mipmaps&&P.mipmaps.length>0)for(let z=0;z<P.mipmaps.length;z++)K(V.__webglFramebuffer[E][z],w,P,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+E,z);else K(V.__webglFramebuffer[E],w,P,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+E,0);m(P)&&g(n.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(C){for(let E=0,z=_.length;E<z;E++){let F=_[E],k=i.get(F),j=n.TEXTURE_2D;(w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(j=w.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(j,k.__webglTexture),O(j,F),K(V.__webglFramebuffer,w,F,n.COLOR_ATTACHMENT0+E,j,0),m(F)&&g(j)}t.unbindTexture()}else{let E=n.TEXTURE_2D;if((w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(E=w.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(E,T.__webglTexture),O(E,P),P.mipmaps&&P.mipmaps.length>0)for(let z=0;z<P.mipmaps.length;z++)K(V.__webglFramebuffer[z],w,P,n.COLOR_ATTACHMENT0,E,z);else K(V.__webglFramebuffer,w,P,n.COLOR_ATTACHMENT0,E,0);m(P)&&g(E),t.unbindTexture()}w.depthBuffer&&ce(w)},this.updateRenderTargetMipmap=function(w){let P=w.textures;for(let V=0,T=P.length;V<T;V++){let _=P[V];if(m(_)){let b=x(w),C=i.get(_).__webglTexture;t.bindTexture(b,C),g(b),t.unbindTexture()}}},this.updateMultisampleRenderTarget=function(w){if(w.samples>0){if($(w)===!1){let P=w.textures,V=w.width,T=w.height,_=n.COLOR_BUFFER_BIT,b=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,C=i.get(w),E=P.length>1;if(E)for(let F=0;F<P.length;F++)t.bindFramebuffer(n.FRAMEBUFFER,C.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+F,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,C.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+F,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,C.__webglMultisampledFramebuffer);let z=w.texture.mipmaps;z&&z.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,C.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,C.__webglFramebuffer);for(let F=0;F<P.length;F++){if(w.resolveDepthBuffer&&(w.depthBuffer&&(_|=n.DEPTH_BUFFER_BIT),w.stencilBuffer&&w.resolveStencilBuffer&&(_|=n.STENCIL_BUFFER_BIT)),E){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,C.__webglColorRenderbuffer[F]);let k=i.get(P[F]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,k,0)}n.blitFramebuffer(0,0,V,T,0,0,V,T,_,n.NEAREST),c===!0&&(q.length=0,W.length=0,q.push(n.COLOR_ATTACHMENT0+F),w.depthBuffer&&w.resolveDepthBuffer===!1&&(q.push(b),W.push(b),n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,W)),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,q))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),E)for(let F=0;F<P.length;F++){t.bindFramebuffer(n.FRAMEBUFFER,C.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+F,n.RENDERBUFFER,C.__webglColorRenderbuffer[F]);let k=i.get(P[F]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,C.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+F,n.TEXTURE_2D,k,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,C.__webglMultisampledFramebuffer)}else if(w.depthBuffer&&w.resolveDepthBuffer===!1&&c){let P=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[P])}}},this.setupDepthRenderbuffer=ce,this.setupFrameBufferTexture=K,this.useMultisampledRTT=$}function fm(n,e){return{convert:function(t,i=zi){let r,s=Ze.getTransfer(i);if(t===Cn)return n.UNSIGNED_BYTE;if(t===lo)return n.UNSIGNED_SHORT_4_4_4_4;if(t===co)return n.UNSIGNED_SHORT_5_5_5_1;if(t===Fl)return n.UNSIGNED_INT_5_9_9_9_REV;if(t===Ol)return n.UNSIGNED_INT_10F_11F_11F_REV;if(t===Ul)return n.BYTE;if(t===Nl)return n.SHORT;if(t===br)return n.UNSIGNED_SHORT;if(t===oo)return n.INT;if(t===ki)return n.UNSIGNED_INT;if(t===Rn)return n.FLOAT;if(t===Sr)return n.HALF_FLOAT;if(t===mu)return n.ALPHA;if(t===gu)return n.RGB;if(t===fn)return n.RGBA;if(t===Ms)return n.DEPTH_COMPONENT;if(t===bs)return n.DEPTH_STENCIL;if(t===Bl)return n.RED;if(t===ho)return n.RED_INTEGER;if(t===vu)return n.RG;if(t===kl)return n.RG_INTEGER;if(t===zl)return n.RGBA_INTEGER;if(t===uo||t===po||t===fo||t===mo)if(s===$e){if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r===null)return null;if(t===uo)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(t===po)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(t===fo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(t===mo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else{if(r=e.get("WEBGL_compressed_texture_s3tc"),r===null)return null;if(t===uo)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(t===po)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(t===fo)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(t===mo)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}if(t===Gl||t===Vl||t===Hl||t===Wl){if(r=e.get("WEBGL_compressed_texture_pvrtc"),r===null)return null;if(t===Gl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(t===Vl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(t===Hl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(t===Wl)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}if(t===jl||t===Xl||t===ql){if(r=e.get("WEBGL_compressed_texture_etc"),r===null)return null;if(t===jl||t===Xl)return s===$e?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(t===ql)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}if(t===Yl||t===Zl||t===Jl||t===Kl||t===$l||t===Ql||t===ec||t===tc||t===nc||t===ic||t===rc||t===sc||t===ac||t===oc){if(r=e.get("WEBGL_compressed_texture_astc"),r===null)return null;if(t===Yl)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(t===Zl)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(t===Jl)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(t===Kl)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(t===$l)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(t===Ql)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(t===ec)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(t===tc)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(t===nc)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(t===ic)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(t===rc)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(t===sc)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(t===ac)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(t===oc)return s===$e?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}if(t===lc||t===cc||t===hc){if(r=e.get("EXT_texture_compression_bptc"),r===null)return null;if(t===lc)return s===$e?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(t===cc)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(t===hc)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}if(t===uc||t===dc||t===pc||t===fc){if(r=e.get("EXT_texture_compression_rgtc"),r===null)return null;if(t===uc)return r.COMPRESSED_RED_RGTC1_EXT;if(t===dc)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(t===pc)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(t===fc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}return t===Tr?n.UNSIGNED_INT_24_8:n[t]!==void 0?n[t]:null}}}var Uc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new rs(e.texture);e.depthNear===t.depthNear&&e.depthFar===t.depthFar||(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new Tt({vertexShader:`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,fragmentShader:`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Je(new ut(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Nc=class extends jn{constructor(e,t){super();let i=this,r=null,s=1,a=null,l="local-floor",c=1,o=null,h=null,d=null,u=null,p=null,f=null,v=typeof XRWebGLBinding<"u",m=new Uc,g={},x=t.getContextAttributes(),y=null,M=null,A=[],S=[],R=new ue,L=null,I=new At;I.viewport=new Ke;let H=new At;H.viewport=new Ke;let J=[I,H],G=new Ja,te=null,O=null;function U(W){let Z=S.indexOf(W.inputSource);if(Z===-1)return;let $=A[Z];$!==void 0&&($.update(W.inputSource,W.frame,o||a),$.dispatchEvent({type:W.type,data:W.inputSource}))}function B(){r.removeEventListener("select",U),r.removeEventListener("selectstart",U),r.removeEventListener("selectend",U),r.removeEventListener("squeeze",U),r.removeEventListener("squeezestart",U),r.removeEventListener("squeezeend",U),r.removeEventListener("end",B),r.removeEventListener("inputsourceschange",Y);for(let W=0;W<A.length;W++){let Z=S[W];Z!==null&&(S[W]=null,A[W].disconnect(Z))}te=null,O=null,m.reset();for(let W in g)delete g[W];e.setRenderTarget(y),p=null,u=null,d=null,r=null,M=null,q.stop(),i.isPresenting=!1,e.setPixelRatio(L),e.setSize(R.width,R.height,!1),i.dispatchEvent({type:"sessionend"})}function Y(W){for(let Z=0;Z<W.removed.length;Z++){let $=W.removed[Z],ae=S.indexOf($);ae>=0&&(S[ae]=null,A[ae].disconnect($))}for(let Z=0;Z<W.added.length;Z++){let $=W.added[Z],ae=S.indexOf($);if(ae===-1){for(let w=0;w<A.length;w++){if(w>=S.length){S.push($),ae=w;break}if(S[w]===null){S[w]=$,ae=w;break}}if(ae===-1)break}let pe=A[ae];pe&&pe.connect($)}}this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(W){let Z=A[W];return Z===void 0&&(Z=new dr,A[W]=Z),Z.getTargetRaySpace()},this.getControllerGrip=function(W){let Z=A[W];return Z===void 0&&(Z=new dr,A[W]=Z),Z.getGripSpace()},this.getHand=function(W){let Z=A[W];return Z===void 0&&(Z=new dr,A[W]=Z),Z.getHandSpace()},this.setFramebufferScaleFactor=function(W){s=W,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(W){l=W,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return o||a},this.setReferenceSpace=function(W){o=W},this.getBaseLayer=function(){return u!==null?u:p},this.getBinding=function(){return d===null&&v&&(d=new XRWebGLBinding(r,t)),d},this.getFrame=function(){return f},this.getSession=function(){return r},this.setSession=async function(W){if(r=W,r!==null){if(y=e.getRenderTarget(),r.addEventListener("select",U),r.addEventListener("selectstart",U),r.addEventListener("selectend",U),r.addEventListener("squeeze",U),r.addEventListener("squeezestart",U),r.addEventListener("squeezeend",U),r.addEventListener("end",B),r.addEventListener("inputsourceschange",Y),x.xrCompatible!==!0&&await t.makeXRCompatible(),L=e.getPixelRatio(),e.getSize(R),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let Z=null,$=null,ae=null;x.depth&&(ae=x.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,Z=x.stencil?bs:Ms,$=x.stencil?Tr:ki);let pe={colorFormat:t.RGBA8,depthFormat:ae,scaleFactor:s};d=this.getBinding(),u=d.createProjectionLayer(pe),r.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),M=new Tn(u.textureWidth,u.textureHeight,{format:fn,type:Cn,depthTexture:new is(u.textureWidth,u.textureHeight,$,void 0,void 0,void 0,void 0,void 0,void 0,Z),stencilBuffer:x.stencil,colorSpace:e.outputColorSpace,samples:x.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1})}else{let Z={antialias:x.antialias,alpha:!0,depth:x.depth,stencil:x.stencil,framebufferScaleFactor:s};p=new XRWebGLLayer(r,t,Z),r.updateRenderState({baseLayer:p}),e.setPixelRatio(1),e.setSize(p.framebufferWidth,p.framebufferHeight,!1),M=new Tn(p.framebufferWidth,p.framebufferHeight,{format:fn,type:Cn,colorSpace:e.outputColorSpace,stencilBuffer:x.stencil,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1})}M.isXRRenderTarget=!0,this.setFoveation(c),o=null,a=await r.requestReferenceSpace(l),q.setContext(r),q.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};let K=new D,ne=new D;function oe(W,Z){Z===null?W.matrixWorld.copy(W.matrix):W.matrixWorld.multiplyMatrices(Z.matrixWorld,W.matrix),W.matrixWorldInverse.copy(W.matrixWorld).invert()}this.updateCamera=function(W){if(r===null)return;let Z=W.near,$=W.far;m.texture!==null&&(m.depthNear>0&&(Z=m.depthNear),m.depthFar>0&&($=m.depthFar)),G.near=H.near=I.near=Z,G.far=H.far=I.far=$,te===G.near&&O===G.far||(r.updateRenderState({depthNear:G.near,depthFar:G.far}),te=G.near,O=G.far),G.layers.mask=6|W.layers.mask,I.layers.mask=3&G.layers.mask,H.layers.mask=5&G.layers.mask;let ae=W.parent,pe=G.cameras;oe(G,ae);for(let w=0;w<pe.length;w++)oe(pe[w],ae);pe.length===2?(function(w,P,V){K.setFromMatrixPosition(P.matrixWorld),ne.setFromMatrixPosition(V.matrixWorld);let T=K.distanceTo(ne),_=P.projectionMatrix.elements,b=V.projectionMatrix.elements,C=_[14]/(_[10]-1),E=_[14]/(_[10]+1),z=(_[9]+1)/_[5],F=(_[9]-1)/_[5],k=(_[8]-1)/_[0],j=(b[8]+1)/b[0],re=C*k,Q=C*j,he=T/(-k+j),me=he*-k;if(P.matrixWorld.decompose(w.position,w.quaternion,w.scale),w.translateX(me),w.translateZ(he),w.matrixWorld.compose(w.position,w.quaternion,w.scale),w.matrixWorldInverse.copy(w.matrixWorld).invert(),_[10]===-1)w.projectionMatrix.copy(P.projectionMatrix),w.projectionMatrixInverse.copy(P.projectionMatrixInverse);else{let ge=C+he,xe=E+he,Ae=re-me,we=Q+(T-me),fe=z*E/xe*ge,be=F*E/xe*ge;w.projectionMatrix.makePerspective(Ae,we,fe,be,ge,xe),w.projectionMatrixInverse.copy(w.projectionMatrix).invert()}})(G,I,H):G.projectionMatrix.copy(I.projectionMatrix),(function(w,P,V){V===null?w.matrix.copy(P.matrixWorld):(w.matrix.copy(V.matrixWorld),w.matrix.invert(),w.matrix.multiply(P.matrixWorld)),w.matrix.decompose(w.position,w.quaternion,w.scale),w.updateMatrixWorld(!0),w.projectionMatrix.copy(P.projectionMatrix),w.projectionMatrixInverse.copy(P.projectionMatrixInverse),w.isPerspectiveCamera&&(w.fov=2*pa*Math.atan(1/w.projectionMatrix.elements[5]),w.zoom=1)})(W,G,ae)},this.getCamera=function(){return G},this.getFoveation=function(){if(u!==null||p!==null)return c},this.setFoveation=function(W){c=W,u!==null&&(u.fixedFoveation=W),p!==null&&p.fixedFoveation!==void 0&&(p.fixedFoveation=W)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(G)},this.getCameraTexture=function(W){return g[W]};let ce=null,q=new sd;q.setAnimationLoop(function(W,Z){if(h=Z.getViewerPose(o||a),f=Z,h!==null){let $=h.views;p!==null&&(e.setRenderTargetFramebuffer(M,p.framebuffer),e.setRenderTarget(M));let ae=!1;$.length!==G.cameras.length&&(G.cameras.length=0,ae=!0);for(let w=0;w<$.length;w++){let P=$[w],V=null;if(p!==null)V=p.getViewport(P);else{let _=d.getViewSubImage(u,P);V=_.viewport,w===0&&(e.setRenderTargetTextures(M,_.colorTexture,_.depthStencilTexture),e.setRenderTarget(M))}let T=J[w];T===void 0&&(T=new At,T.layers.enable(w),T.viewport=new Ke,J[w]=T),T.matrix.fromArray(P.transform.matrix),T.matrix.decompose(T.position,T.quaternion,T.scale),T.projectionMatrix.fromArray(P.projectionMatrix),T.projectionMatrixInverse.copy(T.projectionMatrix).invert(),T.viewport.set(V.x,V.y,V.width,V.height),w===0&&(G.matrix.copy(T.matrix),G.matrix.decompose(G.position,G.quaternion,G.scale)),ae===!0&&G.cameras.push(T)}let pe=r.enabledFeatures;if(pe&&pe.includes("depth-sensing")&&r.depthUsage=="gpu-optimized"&&v){d=i.getBinding();let w=d.getDepthInformation($[0]);w&&w.isValid&&w.texture&&m.init(w,r.renderState)}if(pe&&pe.includes("camera-access")&&v){e.state.unbindTexture(),d=i.getBinding();for(let w=0;w<$.length;w++){let P=$[w].camera;if(P){let V=g[P];V||(V=new rs,g[P]=V);let T=d.getCameraImage(P);V.sourceTexture=T}}}}for(let $=0;$<A.length;$++){let ae=S[$],pe=A[$];ae!==null&&pe!==void 0&&pe.update(ae,Z,o||a)}ce&&ce(W,Z),Z.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:Z}),f=null}),this.setAnimationLoop=function(W){ce=W},this.dispose=function(){}}},Hi=new Ut,mm=new Ne;function gm(n,e){function t(r,s){r.matrixAutoUpdate===!0&&r.updateMatrix(),s.value.copy(r.matrix)}function i(r,s){r.opacity.value=s.opacity,s.color&&r.diffuse.value.copy(s.color),s.emissive&&r.emissive.value.copy(s.emissive).multiplyScalar(s.emissiveIntensity),s.map&&(r.map.value=s.map,t(s.map,r.mapTransform)),s.alphaMap&&(r.alphaMap.value=s.alphaMap,t(s.alphaMap,r.alphaMapTransform)),s.bumpMap&&(r.bumpMap.value=s.bumpMap,t(s.bumpMap,r.bumpMapTransform),r.bumpScale.value=s.bumpScale,s.side===zt&&(r.bumpScale.value*=-1)),s.normalMap&&(r.normalMap.value=s.normalMap,t(s.normalMap,r.normalMapTransform),r.normalScale.value.copy(s.normalScale),s.side===zt&&r.normalScale.value.negate()),s.displacementMap&&(r.displacementMap.value=s.displacementMap,t(s.displacementMap,r.displacementMapTransform),r.displacementScale.value=s.displacementScale,r.displacementBias.value=s.displacementBias),s.emissiveMap&&(r.emissiveMap.value=s.emissiveMap,t(s.emissiveMap,r.emissiveMapTransform)),s.specularMap&&(r.specularMap.value=s.specularMap,t(s.specularMap,r.specularMapTransform)),s.alphaTest>0&&(r.alphaTest.value=s.alphaTest);let a=e.get(s),l=a.envMap,c=a.envMapRotation;l&&(r.envMap.value=l,Hi.copy(c),Hi.x*=-1,Hi.y*=-1,Hi.z*=-1,l.isCubeTexture&&l.isRenderTargetTexture===!1&&(Hi.y*=-1,Hi.z*=-1),r.envMapRotation.value.setFromMatrix4(mm.makeRotationFromEuler(Hi)),r.flipEnvMap.value=l.isCubeTexture&&l.isRenderTargetTexture===!1?-1:1,r.reflectivity.value=s.reflectivity,r.ior.value=s.ior,r.refractionRatio.value=s.refractionRatio),s.lightMap&&(r.lightMap.value=s.lightMap,r.lightMapIntensity.value=s.lightMapIntensity,t(s.lightMap,r.lightMapTransform)),s.aoMap&&(r.aoMap.value=s.aoMap,r.aoMapIntensity.value=s.aoMapIntensity,t(s.aoMap,r.aoMapTransform))}return{refreshFogUniforms:function(r,s){s.color.getRGB(r.fogColor.value,xc(n)),s.isFog?(r.fogNear.value=s.near,r.fogFar.value=s.far):s.isFogExp2&&(r.fogDensity.value=s.density)},refreshMaterialUniforms:function(r,s,a,l,c){s.isMeshBasicMaterial||s.isMeshLambertMaterial?i(r,s):s.isMeshToonMaterial?(i(r,s),(function(o,h){h.gradientMap&&(o.gradientMap.value=h.gradientMap)})(r,s)):s.isMeshPhongMaterial?(i(r,s),(function(o,h){o.specular.value.copy(h.specular),o.shininess.value=Math.max(h.shininess,1e-4)})(r,s)):s.isMeshStandardMaterial?(i(r,s),(function(o,h){o.metalness.value=h.metalness,h.metalnessMap&&(o.metalnessMap.value=h.metalnessMap,t(h.metalnessMap,o.metalnessMapTransform)),o.roughness.value=h.roughness,h.roughnessMap&&(o.roughnessMap.value=h.roughnessMap,t(h.roughnessMap,o.roughnessMapTransform)),h.envMap&&(o.envMapIntensity.value=h.envMapIntensity)})(r,s),s.isMeshPhysicalMaterial&&(function(o,h,d){o.ior.value=h.ior,h.sheen>0&&(o.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),o.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(o.sheenColorMap.value=h.sheenColorMap,t(h.sheenColorMap,o.sheenColorMapTransform)),h.sheenRoughnessMap&&(o.sheenRoughnessMap.value=h.sheenRoughnessMap,t(h.sheenRoughnessMap,o.sheenRoughnessMapTransform))),h.clearcoat>0&&(o.clearcoat.value=h.clearcoat,o.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(o.clearcoatMap.value=h.clearcoatMap,t(h.clearcoatMap,o.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(o.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,t(h.clearcoatRoughnessMap,o.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(o.clearcoatNormalMap.value=h.clearcoatNormalMap,t(h.clearcoatNormalMap,o.clearcoatNormalMapTransform),o.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===zt&&o.clearcoatNormalScale.value.negate())),h.dispersion>0&&(o.dispersion.value=h.dispersion),h.iridescence>0&&(o.iridescence.value=h.iridescence,o.iridescenceIOR.value=h.iridescenceIOR,o.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],o.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(o.iridescenceMap.value=h.iridescenceMap,t(h.iridescenceMap,o.iridescenceMapTransform)),h.iridescenceThicknessMap&&(o.iridescenceThicknessMap.value=h.iridescenceThicknessMap,t(h.iridescenceThicknessMap,o.iridescenceThicknessMapTransform))),h.transmission>0&&(o.transmission.value=h.transmission,o.transmissionSamplerMap.value=d.texture,o.transmissionSamplerSize.value.set(d.width,d.height),h.transmissionMap&&(o.transmissionMap.value=h.transmissionMap,t(h.transmissionMap,o.transmissionMapTransform)),o.thickness.value=h.thickness,h.thicknessMap&&(o.thicknessMap.value=h.thicknessMap,t(h.thicknessMap,o.thicknessMapTransform)),o.attenuationDistance.value=h.attenuationDistance,o.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(o.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(o.anisotropyMap.value=h.anisotropyMap,t(h.anisotropyMap,o.anisotropyMapTransform))),o.specularIntensity.value=h.specularIntensity,o.specularColor.value.copy(h.specularColor),h.specularColorMap&&(o.specularColorMap.value=h.specularColorMap,t(h.specularColorMap,o.specularColorMapTransform)),h.specularIntensityMap&&(o.specularIntensityMap.value=h.specularIntensityMap,t(h.specularIntensityMap,o.specularIntensityMapTransform))})(r,s,c)):s.isMeshMatcapMaterial?(i(r,s),(function(o,h){h.matcap&&(o.matcap.value=h.matcap)})(r,s)):s.isMeshDepthMaterial?i(r,s):s.isMeshDistanceMaterial?(i(r,s),(function(o,h){let d=e.get(h).light;o.referencePosition.value.setFromMatrixPosition(d.matrixWorld),o.nearDistance.value=d.shadow.camera.near,o.farDistance.value=d.shadow.camera.far})(r,s)):s.isMeshNormalMaterial?i(r,s):s.isLineBasicMaterial?((function(o,h){o.diffuse.value.copy(h.color),o.opacity.value=h.opacity,h.map&&(o.map.value=h.map,t(h.map,o.mapTransform))})(r,s),s.isLineDashedMaterial&&(function(o,h){o.dashSize.value=h.dashSize,o.totalSize.value=h.dashSize+h.gapSize,o.scale.value=h.scale})(r,s)):s.isPointsMaterial?(function(o,h,d,u){o.diffuse.value.copy(h.color),o.opacity.value=h.opacity,o.size.value=h.size*d,o.scale.value=.5*u,h.map&&(o.map.value=h.map,t(h.map,o.uvTransform)),h.alphaMap&&(o.alphaMap.value=h.alphaMap,t(h.alphaMap,o.alphaMapTransform)),h.alphaTest>0&&(o.alphaTest.value=h.alphaTest)})(r,s,a,l):s.isSpriteMaterial?(function(o,h){o.diffuse.value.copy(h.color),o.opacity.value=h.opacity,o.rotation.value=h.rotation,h.map&&(o.map.value=h.map,t(h.map,o.mapTransform)),h.alphaMap&&(o.alphaMap.value=h.alphaMap,t(h.alphaMap,o.alphaMapTransform)),h.alphaTest>0&&(o.alphaTest.value=h.alphaTest)})(r,s):s.isShadowMaterial?(r.color.value.copy(s.color),r.opacity.value=s.opacity):s.isShaderMaterial&&(s.uniformsNeedUpdate=!1)}}}function vm(n,e,t,i){let r={},s={},a=[],l=n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS);function c(d,u,p,f){let v=d.value,m=u+"_"+p;if(f[m]===void 0)return f[m]=typeof v=="number"||typeof v=="boolean"?v:v.clone(),!0;{let g=f[m];if(typeof v=="number"||typeof v=="boolean"){if(g!==v)return f[m]=v,!0}else if(g.equals(v)===!1)return g.copy(v),!0}return!1}function o(d){let u={boundary:0,storage:0};return typeof d=="number"||typeof d=="boolean"?(u.boundary=4,u.storage=4):d.isVector2?(u.boundary=8,u.storage=8):d.isVector3||d.isColor?(u.boundary=16,u.storage=12):d.isVector4?(u.boundary=16,u.storage=16):d.isMatrix3?(u.boundary=48,u.storage=48):d.isMatrix4?(u.boundary=64,u.storage=64):d.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",d),u}function h(d){let u=d.target;u.removeEventListener("dispose",h);let p=a.indexOf(u.__bindingPointIndex);a.splice(p,1),n.deleteBuffer(r[u.id]),delete r[u.id],delete s[u.id]}return{bind:function(d,u){let p=u.program;i.uniformBlockBinding(d,p)},update:function(d,u){let p=r[d.id];p===void 0&&((function(m){let g=m.uniforms,x=0,y=16;for(let A=0,S=g.length;A<S;A++){let R=Array.isArray(g[A])?g[A]:[g[A]];for(let L=0,I=R.length;L<I;L++){let H=R[L],J=Array.isArray(H.value)?H.value:[H.value];for(let G=0,te=J.length;G<te;G++){let O=o(J[G]),U=x%y,B=U%O.boundary,Y=U+B;x+=B,Y!==0&&y-Y<O.storage&&(x+=y-Y),H.__data=new Float32Array(O.storage/Float32Array.BYTES_PER_ELEMENT),H.__offset=x,x+=O.storage}}}let M=x%y;M>0&&(x+=y-M),m.__size=x,m.__cache={}})(d),p=(function(m){let g=(function(){for(let A=0;A<l;A++)if(a.indexOf(A)===-1)return a.push(A),A;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0})();m.__bindingPointIndex=g;let x=n.createBuffer(),y=m.__size,M=m.usage;return n.bindBuffer(n.UNIFORM_BUFFER,x),n.bufferData(n.UNIFORM_BUFFER,y,M),n.bindBuffer(n.UNIFORM_BUFFER,null),n.bindBufferBase(n.UNIFORM_BUFFER,g,x),x})(d),r[d.id]=p,d.addEventListener("dispose",h));let f=u.program;i.updateUBOMapping(d,f);let v=e.render.frame;s[d.id]!==v&&((function(m){let g=r[m.id],x=m.uniforms,y=m.__cache;n.bindBuffer(n.UNIFORM_BUFFER,g);for(let M=0,A=x.length;M<A;M++){let S=Array.isArray(x[M])?x[M]:[x[M]];for(let R=0,L=S.length;R<L;R++){let I=S[R];if(c(I,M,R,y)===!0){let H=I.__offset,J=Array.isArray(I.value)?I.value:[I.value],G=0;for(let te=0;te<J.length;te++){let O=J[te],U=o(O);typeof O=="number"||typeof O=="boolean"?(I.__data[0]=O,n.bufferSubData(n.UNIFORM_BUFFER,H+G,I.__data)):O.isMatrix3?(I.__data[0]=O.elements[0],I.__data[1]=O.elements[1],I.__data[2]=O.elements[2],I.__data[3]=0,I.__data[4]=O.elements[3],I.__data[5]=O.elements[4],I.__data[6]=O.elements[5],I.__data[7]=0,I.__data[8]=O.elements[6],I.__data[9]=O.elements[7],I.__data[10]=O.elements[8],I.__data[11]=0):(O.toArray(I.__data,G),G+=U.storage/Float32Array.BYTES_PER_ELEMENT)}n.bufferSubData(n.UNIFORM_BUFFER,H,I.__data)}}}n.bindBuffer(n.UNIFORM_BUFFER,null)})(d),s[d.id]=v)},dispose:function(){for(let d in r)n.deleteBuffer(r[d]);a=[],r={},s={}}}}var yo=class{constructor(e={}){let{canvas:t=Cu(),context:i=null,depth:r=!0,stencil:s=!1,alpha:a=!1,antialias:l=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:o=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1}=e,p;if(this.isWebGLRenderer=!0,i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=a;let f=new Uint32Array(4),v=new Int32Array(4),m=null,g=null,x=[],y=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Zn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let M=this,A=!1;this._outputColorSpace=et;let S=0,R=0,L=null,I=-1,H=null,J=new Ke,G=new Ke,te=null,O=new Ce(0),U=0,B=t.width,Y=t.height,K=1,ne=null,oe=null,ce=new Ke(0,0,B,Y),q=new Ke(0,0,B,Y),W=!1,Z=new ui,$=!1,ae=!1,pe=new Ne,w=new D,P=new Ke,V={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},T=!1;function _(){return L===null?K:1}let b,C,E,z,F,k,j,re,Q,he,me,ge,xe,Ae,we,fe,be,Ee,Qe,ye,je,ze,on,Nn,X=i;function Mt(N,ee){return t.getContext(N,ee)}try{let N={alpha:!0,depth:r,stencil:s,antialias:l,premultipliedAlpha:c,preserveDrawingBuffer:o,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"180"}`),t.addEventListener("webglcontextlost",Mi,!1),t.addEventListener("webglcontextrestored",bi,!1),t.addEventListener("webglcontextcreationerror",Fr,!1),X===null){let ee="webgl2";if(X=Mt(ee,N),X===null)throw Mt(ee)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(N){throw console.error("THREE.WebGLRenderer: "+N.message),N}function Pt(){b=new $p(X),b.init(),ze=new fm(X,b),C=new qp(X,b,e,ze),E=new dm(X,b),C.reversedDepthBuffer&&u&&E.buffers.depth.setReversed(!0),z=new tf(X),F=new nm,k=new pm(X,b,E,F,C,ze,z),j=new Zp(M),re=new Kp(M),Q=new Vp(X),on=new jp(X,Q),he=new Qp(X,Q,z,on),me=new rf(X,he,Q,z),Qe=new nf(X,C,k),fe=new Yp(F),ge=new tm(M,j,re,b,C,on,fe),xe=new gm(M,F),Ae=new rm,we=new cm(b),Ee=new Wp(M,j,re,E,me,p,c),be=new hm(M,me,C),Nn=new vm(X,z,C,E),ye=new Xp(X,b,z),je=new ef(X,b,z),z.programs=ge.programs,M.capabilities=C,M.extensions=b,M.properties=F,M.renderLists=Ae,M.shadowMap=be,M.state=E,M.info=z}Pt();let at=new Nc(M,X);function Mi(N){N.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),A=!0}function bi(){console.log("THREE.WebGLRenderer: Context Restored."),A=!1;let N=z.autoReset,ee=be.enabled,se=be.autoUpdate,le=be.needsUpdate,ie=be.type;Pt(),z.autoReset=N,be.enabled=ee,be.autoUpdate=se,be.needsUpdate=le,be.type=ie}function Fr(N){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",N.statusMessage)}function Ls(N){let ee=N.target;ee.removeEventListener("dispose",Ls),(function(se){(function(le){let ie=F.get(le).programs;ie!==void 0&&(ie.forEach(function(de){ge.releaseProgram(de)}),le.isShaderMaterial&&ge.releaseShaderCache(le))})(se),F.remove(se)})(ee)}function Do(N,ee,se){N.transparent===!0&&N.side===tt&&N.forceSinglePass===!1?(N.side=zt,N.needsUpdate=!0,Us(N,ee,se),N.side=Ni,N.needsUpdate=!0,Us(N,ee,se),N.side=tt):Us(N,ee,se)}this.xr=at,this.getContext=function(){return X},this.getContextAttributes=function(){return X.getContextAttributes()},this.forceContextLoss=function(){let N=b.get("WEBGL_lose_context");N&&N.loseContext()},this.forceContextRestore=function(){let N=b.get("WEBGL_lose_context");N&&N.restoreContext()},this.getPixelRatio=function(){return K},this.setPixelRatio=function(N){N!==void 0&&(K=N,this.setSize(B,Y,!1))},this.getSize=function(N){return N.set(B,Y)},this.setSize=function(N,ee,se=!0){at.isPresenting?console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting."):(B=N,Y=ee,t.width=Math.floor(N*K),t.height=Math.floor(ee*K),se===!0&&(t.style.width=N+"px",t.style.height=ee+"px"),this.setViewport(0,0,N,ee))},this.getDrawingBufferSize=function(N){return N.set(B*K,Y*K).floor()},this.setDrawingBufferSize=function(N,ee,se){B=N,Y=ee,K=se,t.width=Math.floor(N*se),t.height=Math.floor(ee*se),this.setViewport(0,0,N,ee)},this.getCurrentViewport=function(N){return N.copy(J)},this.getViewport=function(N){return N.copy(ce)},this.setViewport=function(N,ee,se,le){N.isVector4?ce.set(N.x,N.y,N.z,N.w):ce.set(N,ee,se,le),E.viewport(J.copy(ce).multiplyScalar(K).round())},this.getScissor=function(N){return N.copy(q)},this.setScissor=function(N,ee,se,le){N.isVector4?q.set(N.x,N.y,N.z,N.w):q.set(N,ee,se,le),E.scissor(G.copy(q).multiplyScalar(K).round())},this.getScissorTest=function(){return W},this.setScissorTest=function(N){E.setScissorTest(W=N)},this.setOpaqueSort=function(N){ne=N},this.setTransparentSort=function(N){oe=N},this.getClearColor=function(N){return N.copy(Ee.getClearColor())},this.setClearColor=function(){Ee.setClearColor(...arguments)},this.getClearAlpha=function(){return Ee.getClearAlpha()},this.setClearAlpha=function(){Ee.setClearAlpha(...arguments)},this.clear=function(N=!0,ee=!0,se=!0){let le=0;if(N){let ie=!1;if(L!==null){let de=L.texture.format;ie=de===zl||de===kl||de===ho}if(ie){let de=L.texture.type,Me=de===Cn||de===ki||de===br||de===Tr||de===lo||de===co,Se=Ee.getClearColor(),Pe=Ee.getClearAlpha(),Le=Se.r,Ue=Se.g,De=Se.b;Me?(f[0]=Le,f[1]=Ue,f[2]=De,f[3]=Pe,X.clearBufferuiv(X.COLOR,0,f)):(v[0]=Le,v[1]=Ue,v[2]=De,v[3]=Pe,X.clearBufferiv(X.COLOR,0,v))}else le|=X.COLOR_BUFFER_BIT}ee&&(le|=X.DEPTH_BUFFER_BIT),se&&(le|=X.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),X.clear(le)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",Mi,!1),t.removeEventListener("webglcontextrestored",bi,!1),t.removeEventListener("webglcontextcreationerror",Fr,!1),Ee.dispose(),Ae.dispose(),we.dispose(),F.dispose(),j.dispose(),re.dispose(),me.dispose(),on.dispose(),Nn.dispose(),ge.dispose(),at.dispose(),at.removeEventListener("sessionstart",Yc),at.removeEventListener("sessionend",Zc),Si.stop()},this.renderBufferDirect=function(N,ee,se,le,ie,de){ee===null&&(ee=V);let Me=ie.isMesh&&ie.matrixWorld.determinant()<0,Se=(function(Xe,ot,Et,Ve,Fe){ot.isScene!==!0&&(ot=V),k.resetTextureUnits();let ln=ot.fog,Fo=Ve.isMeshStandardMaterial?ot.environment:null,Ns=L===null?M.outputColorSpace:L.isXRRenderTarget===!0?L.texture.colorSpace:Pi,ei=(Ve.isMeshStandardMaterial?re:j).get(Ve.envMap||Fo),gn=Ve.vertexColors===!0&&!!Et.attributes.color&&Et.attributes.color.itemSize===4,qi=!!Et.attributes.tangent&&(!!Ve.normalMap||Ve.anisotropy>0),Fn=!!Et.morphAttributes.position,Oo=!!Et.morphAttributes.normal,Yi=!!Et.morphAttributes.color,th=Zn;Ve.toneMapped&&(L!==null&&L.isXRRenderTarget!==!0||(th=M.toneMapping));let nh=Et.morphAttributes.position||Et.morphAttributes.normal||Et.morphAttributes.color,Jd=nh!==void 0?nh.length:0,qe=F.get(Ve),Kd=g.state.lights;if($===!0&&(ae===!0||Xe!==H)){let tn=Xe===H&&Ve.id===I;fe.setState(Ve,Xe,tn)}let cn=!1;Ve.version===qe.__version?qe.needsLights&&qe.lightsStateVersion!==Kd.state.version||qe.outputColorSpace!==Ns||Fe.isBatchedMesh&&qe.batching===!1?cn=!0:Fe.isBatchedMesh||qe.batching!==!0?Fe.isBatchedMesh&&qe.batchingColor===!0&&Fe.colorTexture===null||Fe.isBatchedMesh&&qe.batchingColor===!1&&Fe.colorTexture!==null||Fe.isInstancedMesh&&qe.instancing===!1?cn=!0:Fe.isInstancedMesh||qe.instancing!==!0?Fe.isSkinnedMesh&&qe.skinning===!1?cn=!0:Fe.isSkinnedMesh||qe.skinning!==!0?Fe.isInstancedMesh&&qe.instancingColor===!0&&Fe.instanceColor===null||Fe.isInstancedMesh&&qe.instancingColor===!1&&Fe.instanceColor!==null||Fe.isInstancedMesh&&qe.instancingMorph===!0&&Fe.morphTexture===null||Fe.isInstancedMesh&&qe.instancingMorph===!1&&Fe.morphTexture!==null||qe.envMap!==ei||Ve.fog===!0&&qe.fog!==ln?cn=!0:qe.numClippingPlanes===void 0||qe.numClippingPlanes===fe.numPlanes&&qe.numIntersection===fe.numIntersection?(qe.vertexAlphas!==gn||qe.vertexTangents!==qi||qe.morphTargets!==Fn||qe.morphNormals!==Oo||qe.morphColors!==Yi||qe.toneMapping!==th||qe.morphTargetsCount!==Jd)&&(cn=!0):cn=!0:cn=!0:cn=!0:cn=!0:(cn=!0,qe.__version=Ve.version);let Ti=qe.currentProgram;cn===!0&&(Ti=Us(Ve,ot,Fe));let ih=!1,Or=!1,Bo=!1,pt=Ti.getUniforms(),ti=qe.uniforms;if(E.useProgram(Ti.program)&&(ih=!0,Or=!0,Bo=!0),Ve.id!==I&&(I=Ve.id,Or=!0),ih||H!==Xe){E.buffers.depth.getReversed()&&Xe.reversedDepth!==!0&&(Xe._reversedDepth=!0,Xe.updateProjectionMatrix()),pt.setValue(X,"projectionMatrix",Xe.projectionMatrix),pt.setValue(X,"viewMatrix",Xe.matrixWorldInverse);let tn=pt.map.cameraPosition;tn!==void 0&&tn.setValue(X,w.setFromMatrixPosition(Xe.matrixWorld)),C.logarithmicDepthBuffer&&pt.setValue(X,"logDepthBufFC",2/(Math.log(Xe.far+1)/Math.LN2)),(Ve.isMeshPhongMaterial||Ve.isMeshToonMaterial||Ve.isMeshLambertMaterial||Ve.isMeshBasicMaterial||Ve.isMeshStandardMaterial||Ve.isShaderMaterial)&&pt.setValue(X,"isOrthographic",Xe.isOrthographicCamera===!0),H!==Xe&&(H=Xe,Or=!0,Bo=!0)}if(Fe.isSkinnedMesh){pt.setOptional(X,Fe,"bindMatrix"),pt.setOptional(X,Fe,"bindMatrixInverse");let tn=Fe.skeleton;tn&&(tn.boneTexture===null&&tn.computeBoneTexture(),pt.setValue(X,"boneTexture",tn.boneTexture,k))}Fe.isBatchedMesh&&(pt.setOptional(X,Fe,"batchingTexture"),pt.setValue(X,"batchingTexture",Fe._matricesTexture,k),pt.setOptional(X,Fe,"batchingIdTexture"),pt.setValue(X,"batchingIdTexture",Fe._indirectTexture,k),pt.setOptional(X,Fe,"batchingColorTexture"),Fe._colorsTexture!==null&&pt.setValue(X,"batchingColorTexture",Fe._colorsTexture,k));let ko=Et.morphAttributes;ko.position===void 0&&ko.normal===void 0&&ko.color===void 0||Qe.update(Fe,Et,Ti),(Or||qe.receiveShadow!==Fe.receiveShadow)&&(qe.receiveShadow=Fe.receiveShadow,pt.setValue(X,"receiveShadow",Fe.receiveShadow)),Ve.isMeshGouraudMaterial&&Ve.envMap!==null&&(ti.envMap.value=ei,ti.flipEnvMap.value=ei.isCubeTexture&&ei.isRenderTargetTexture===!1?-1:1),Ve.isMeshStandardMaterial&&Ve.envMap===null&&ot.environment!==null&&(ti.envMapIntensity.value=ot.environmentIntensity),Or&&(pt.setValue(X,"toneMappingExposure",M.toneMappingExposure),qe.needsLights&&(hn=Bo,(vn=ti).ambientLightColor.needsUpdate=hn,vn.lightProbe.needsUpdate=hn,vn.directionalLights.needsUpdate=hn,vn.directionalLightShadows.needsUpdate=hn,vn.pointLights.needsUpdate=hn,vn.pointLightShadows.needsUpdate=hn,vn.spotLights.needsUpdate=hn,vn.spotLightShadows.needsUpdate=hn,vn.rectAreaLights.needsUpdate=hn,vn.hemisphereLights.needsUpdate=hn),ln&&Ve.fog===!0&&xe.refreshFogUniforms(ti,ln),xe.refreshMaterialUniforms(ti,Ve,K,Y,g.state.transmissionRenderTarget[Xe.id]),Ar.upload(X,Qc(qe),ti,k));var vn,hn;if(Ve.isShaderMaterial&&Ve.uniformsNeedUpdate===!0&&(Ar.upload(X,Qc(qe),ti,k),Ve.uniformsNeedUpdate=!1),Ve.isSpriteMaterial&&pt.setValue(X,"center",Fe.center),pt.setValue(X,"modelViewMatrix",Fe.modelViewMatrix),pt.setValue(X,"normalMatrix",Fe.normalMatrix),pt.setValue(X,"modelMatrix",Fe.matrixWorld),Ve.isShaderMaterial||Ve.isRawShaderMaterial){let tn=Ve.uniformsGroups;for(let zo=0,$d=tn.length;zo<$d;zo++){let rh=tn[zo];Nn.update(rh,Ti),Nn.bind(rh,Ti)}}return Ti})(N,ee,se,le,ie);E.setMaterial(le,Me);let Pe=se.index,Le=1;if(le.wireframe===!0){if(Pe=he.getWireframeAttribute(se),Pe===void 0)return;Le=2}let Ue=se.drawRange,De=se.attributes.position,Ge=Ue.start*Le,it=(Ue.start+Ue.count)*Le;de!==null&&(Ge=Math.max(Ge,de.start*Le),it=Math.min(it,(de.start+de.count)*Le)),Pe!==null?(Ge=Math.max(Ge,0),it=Math.min(it,Pe.count)):De!=null&&(Ge=Math.max(Ge,0),it=Math.min(it,De.count));let ct=it-Ge;if(ct<0||ct===1/0)return;let dt;on.setup(ie,le,Se,se,Pe);let rt=ye;if(Pe!==null&&(dt=Q.get(Pe),rt=je,rt.setIndex(dt)),ie.isMesh)le.wireframe===!0?(E.setLineWidth(le.wireframeLinewidth*_()),rt.setMode(X.LINES)):rt.setMode(X.TRIANGLES);else if(ie.isLine){let Xe=le.linewidth;Xe===void 0&&(Xe=1),E.setLineWidth(Xe*_()),ie.isLineSegments?rt.setMode(X.LINES):ie.isLineLoop?rt.setMode(X.LINE_LOOP):rt.setMode(X.LINE_STRIP)}else ie.isPoints?rt.setMode(X.POINTS):ie.isSprite&&rt.setMode(X.TRIANGLES);if(ie.isBatchedMesh)if(ie._multiDrawInstances!==null)lr("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),rt.renderMultiDrawInstances(ie._multiDrawStarts,ie._multiDrawCounts,ie._multiDrawCount,ie._multiDrawInstances);else if(b.get("WEBGL_multi_draw"))rt.renderMultiDraw(ie._multiDrawStarts,ie._multiDrawCounts,ie._multiDrawCount);else{let Xe=ie._multiDrawStarts,ot=ie._multiDrawCounts,Et=ie._multiDrawCount,Ve=Pe?Q.get(Pe).bytesPerElement:1,Fe=F.get(le).currentProgram.getUniforms();for(let ln=0;ln<Et;ln++)Fe.setValue(X,"_gl_DrawID",ln),rt.render(Xe[ln]/Ve,ot[ln])}else if(ie.isInstancedMesh)rt.renderInstances(Ge,ct,ie.count);else if(se.isInstancedBufferGeometry){let Xe=se._maxInstanceCount!==void 0?se._maxInstanceCount:1/0,ot=Math.min(se.instanceCount,Xe);rt.renderInstances(Ge,ct,ot)}else rt.render(Ge,ct)},this.compile=function(N,ee,se=null){se===null&&(se=N),g=we.get(se),g.init(ee),y.push(g),se.traverseVisible(function(ie){ie.isLight&&ie.layers.test(ee.layers)&&(g.pushLight(ie),ie.castShadow&&g.pushShadow(ie))}),N!==se&&N.traverseVisible(function(ie){ie.isLight&&ie.layers.test(ee.layers)&&(g.pushLight(ie),ie.castShadow&&g.pushShadow(ie))}),g.setupLights();let le=new Set;return N.traverse(function(ie){if(!(ie.isMesh||ie.isPoints||ie.isLine||ie.isSprite))return;let de=ie.material;if(de)if(Array.isArray(de))for(let Me=0;Me<de.length;Me++){let Se=de[Me];Do(Se,se,ie),le.add(Se)}else Do(de,se,ie),le.add(de)}),g=y.pop(),le},this.compileAsync=function(N,ee,se=null){let le=this.compile(N,ee,se);return new Promise(ie=>{function de(){le.forEach(function(Me){F.get(Me).currentProgram.isReady()&&le.delete(Me)}),le.size!==0?setTimeout(de,10):ie(N)}b.get("KHR_parallel_shader_compile")!==null?de():setTimeout(de,10)})};let Uo=null;function Yc(){Si.stop()}function Zc(){Si.start()}let Si=new sd;function No(N,ee,se,le){if(N.visible===!1)return;if(N.layers.test(ee.layers)){if(N.isGroup)se=N.renderOrder;else if(N.isLOD)N.autoUpdate===!0&&N.update(ee);else if(N.isLight)g.pushLight(N),N.castShadow&&g.pushShadow(N);else if(N.isSprite){if(!N.frustumCulled||Z.intersectsSprite(N)){le&&P.setFromMatrixPosition(N.matrixWorld).applyMatrix4(pe);let de=me.update(N),Me=N.material;Me.visible&&m.push(N,de,Me,se,P.z,null)}}else if((N.isMesh||N.isLine||N.isPoints)&&(!N.frustumCulled||Z.intersectsObject(N))){let de=me.update(N),Me=N.material;if(le&&(N.boundingSphere!==void 0?(N.boundingSphere===null&&N.computeBoundingSphere(),P.copy(N.boundingSphere.center)):(de.boundingSphere===null&&de.computeBoundingSphere(),P.copy(de.boundingSphere.center)),P.applyMatrix4(N.matrixWorld).applyMatrix4(pe)),Array.isArray(Me)){let Se=de.groups;for(let Pe=0,Le=Se.length;Pe<Le;Pe++){let Ue=Se[Pe],De=Me[Ue.materialIndex];De&&De.visible&&m.push(N,de,De,se,P.z,Ue)}}else Me.visible&&m.push(N,de,Me,se,P.z,null)}}let ie=N.children;for(let de=0,Me=ie.length;de<Me;de++)No(ie[de],ee,se,le)}function Jc(N,ee,se,le){let ie=N.opaque,de=N.transmissive,Me=N.transparent;g.setupLightsView(se),$===!0&&fe.setGlobalState(M.clippingPlanes,se),le&&E.viewport(J.copy(le)),ie.length>0&&Ds(ie,ee,se),de.length>0&&Ds(de,ee,se),Me.length>0&&Ds(Me,ee,se),E.buffers.depth.setTest(!0),E.buffers.depth.setMask(!0),E.buffers.color.setMask(!0),E.setPolygonOffset(!1)}function Kc(N,ee,se,le){if((se.isScene===!0?se.overrideMaterial:null)!==null)return;g.state.transmissionRenderTarget[le.id]===void 0&&(g.state.transmissionRenderTarget[le.id]=new Tn(1,1,{generateMipmaps:!0,type:b.has("EXT_color_buffer_half_float")||b.has("EXT_color_buffer_float")?Sr:Cn,minFilter:Bi,samples:4,stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:Ze.workingColorSpace}));let ie=g.state.transmissionRenderTarget[le.id],de=le.viewport||J;ie.setSize(de.z*M.transmissionResolutionScale,de.w*M.transmissionResolutionScale);let Me=M.getRenderTarget(),Se=M.getActiveCubeFace(),Pe=M.getActiveMipmapLevel();M.setRenderTarget(ie),M.getClearColor(O),U=M.getClearAlpha(),U<1&&M.setClearColor(16777215,.5),M.clear(),T&&Ee.render(se);let Le=M.toneMapping;M.toneMapping=Zn;let Ue=le.viewport;if(le.viewport!==void 0&&(le.viewport=void 0),g.setupLightsView(le),$===!0&&fe.setGlobalState(M.clippingPlanes,le),Ds(N,se,le),k.updateMultisampleRenderTarget(ie),k.updateRenderTargetMipmap(ie),b.has("WEBGL_multisampled_render_to_texture")===!1){let De=!1;for(let Ge=0,it=ee.length;Ge<it;Ge++){let ct=ee[Ge],dt=ct.object,rt=ct.geometry,Xe=ct.material,ot=ct.group;if(Xe.side===tt&&dt.layers.test(le.layers)){let Et=Xe.side;Xe.side=zt,Xe.needsUpdate=!0,$c(dt,se,le,rt,Xe,ot),Xe.side=Et,Xe.needsUpdate=!0,De=!0}}De===!0&&(k.updateMultisampleRenderTarget(ie),k.updateRenderTargetMipmap(ie))}M.setRenderTarget(Me,Se,Pe),M.setClearColor(O,U),Ue!==void 0&&(le.viewport=Ue),M.toneMapping=Le}function Ds(N,ee,se){let le=ee.isScene===!0?ee.overrideMaterial:null;for(let ie=0,de=N.length;ie<de;ie++){let Me=N[ie],Se=Me.object,Pe=Me.geometry,Le=Me.group,Ue=Me.material;Ue.allowOverride===!0&&le!==null&&(Ue=le),Se.layers.test(se.layers)&&$c(Se,ee,se,Pe,Ue,Le)}}function $c(N,ee,se,le,ie,de){N.onBeforeRender(M,ee,se,le,ie,de),N.modelViewMatrix.multiplyMatrices(se.matrixWorldInverse,N.matrixWorld),N.normalMatrix.getNormalMatrix(N.modelViewMatrix),ie.onBeforeRender(M,ee,se,le,N,de),ie.transparent===!0&&ie.side===tt&&ie.forceSinglePass===!1?(ie.side=zt,ie.needsUpdate=!0,M.renderBufferDirect(se,ee,le,ie,N,de),ie.side=Ni,ie.needsUpdate=!0,M.renderBufferDirect(se,ee,le,ie,N,de),ie.side=tt):M.renderBufferDirect(se,ee,le,ie,N,de),N.onAfterRender(M,ee,se,le,ie,de)}function Us(N,ee,se){ee.isScene!==!0&&(ee=V);let le=F.get(N),ie=g.state.lights,de=g.state.shadowsArray,Me=ie.state.version,Se=ge.getParameters(N,ie.state,de,ee,se),Pe=ge.getProgramCacheKey(Se),Le=le.programs;le.environment=N.isMeshStandardMaterial?ee.environment:null,le.fog=ee.fog,le.envMap=(N.isMeshStandardMaterial?re:j).get(N.envMap||le.environment),le.envMapRotation=le.environment!==null&&N.envMap===null?ee.environmentRotation:N.envMapRotation,Le===void 0&&(N.addEventListener("dispose",Ls),Le=new Map,le.programs=Le);let Ue=Le.get(Pe);if(Ue!==void 0){if(le.currentProgram===Ue&&le.lightsStateVersion===Me)return eh(N,Se),Ue}else Se.uniforms=ge.getUniforms(N),N.onBeforeCompile(Se,M),Ue=ge.acquireProgram(Se,Pe),Le.set(Pe,Ue),le.uniforms=Se.uniforms;let De=le.uniforms;return(N.isShaderMaterial||N.isRawShaderMaterial)&&N.clipping!==!0||(De.clippingPlanes=fe.uniform),eh(N,Se),le.needsLights=(function(Ge){return Ge.isMeshLambertMaterial||Ge.isMeshToonMaterial||Ge.isMeshPhongMaterial||Ge.isMeshStandardMaterial||Ge.isShadowMaterial||Ge.isShaderMaterial&&Ge.lights===!0})(N),le.lightsStateVersion=Me,le.needsLights&&(De.ambientLightColor.value=ie.state.ambient,De.lightProbe.value=ie.state.probe,De.directionalLights.value=ie.state.directional,De.directionalLightShadows.value=ie.state.directionalShadow,De.spotLights.value=ie.state.spot,De.spotLightShadows.value=ie.state.spotShadow,De.rectAreaLights.value=ie.state.rectArea,De.ltc_1.value=ie.state.rectAreaLTC1,De.ltc_2.value=ie.state.rectAreaLTC2,De.pointLights.value=ie.state.point,De.pointLightShadows.value=ie.state.pointShadow,De.hemisphereLights.value=ie.state.hemi,De.directionalShadowMap.value=ie.state.directionalShadowMap,De.directionalShadowMatrix.value=ie.state.directionalShadowMatrix,De.spotShadowMap.value=ie.state.spotShadowMap,De.spotLightMatrix.value=ie.state.spotLightMatrix,De.spotLightMap.value=ie.state.spotLightMap,De.pointShadowMap.value=ie.state.pointShadowMap,De.pointShadowMatrix.value=ie.state.pointShadowMatrix),le.currentProgram=Ue,le.uniformsList=null,Ue}function Qc(N){if(N.uniformsList===null){let ee=N.currentProgram.getUniforms();N.uniformsList=Ar.seqWithValue(ee.seq,N.uniforms)}return N.uniformsList}function eh(N,ee){let se=F.get(N);se.outputColorSpace=ee.outputColorSpace,se.batching=ee.batching,se.batchingColor=ee.batchingColor,se.instancing=ee.instancing,se.instancingColor=ee.instancingColor,se.instancingMorph=ee.instancingMorph,se.skinning=ee.skinning,se.morphTargets=ee.morphTargets,se.morphNormals=ee.morphNormals,se.morphColors=ee.morphColors,se.morphTargetsCount=ee.morphTargetsCount,se.numClippingPlanes=ee.numClippingPlanes,se.numIntersection=ee.numClipIntersection,se.vertexAlphas=ee.vertexAlphas,se.vertexTangents=ee.vertexTangents,se.toneMapping=ee.toneMapping}Si.setAnimationLoop(function(N){Uo&&Uo(N)}),typeof self<"u"&&Si.setContext(self),this.setAnimationLoop=function(N){Uo=N,at.setAnimationLoop(N),N===null?Si.stop():Si.start()},at.addEventListener("sessionstart",Yc),at.addEventListener("sessionend",Zc),this.render=function(N,ee){if(ee!==void 0&&ee.isCamera!==!0)return void console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");if(A===!0)return;if(N.matrixWorldAutoUpdate===!0&&N.updateMatrixWorld(),ee.parent===null&&ee.matrixWorldAutoUpdate===!0&&ee.updateMatrixWorld(),at.enabled===!0&&at.isPresenting===!0&&(at.cameraAutoUpdate===!0&&at.updateCamera(ee),ee=at.getCamera()),N.isScene===!0&&N.onBeforeRender(M,N,ee,L),g=we.get(N,y.length),g.init(ee),y.push(g),pe.multiplyMatrices(ee.projectionMatrix,ee.matrixWorldInverse),Z.setFromProjectionMatrix(pe,Wn,ee.reversedDepth),ae=this.localClippingEnabled,$=fe.init(this.clippingPlanes,ae),m=Ae.get(N,x.length),m.init(),x.push(m),at.enabled===!0&&at.isPresenting===!0){let de=M.xr.getDepthSensingMesh();de!==null&&No(de,ee,-1/0,M.sortObjects)}No(N,ee,0,M.sortObjects),m.finish(),M.sortObjects===!0&&m.sort(ne,oe),T=at.enabled===!1||at.isPresenting===!1||at.hasDepthSensing()===!1,T&&Ee.addToRenderList(m,N),this.info.render.frame++,$===!0&&fe.beginShadows();let se=g.state.shadowsArray;be.render(se,N,ee),$===!0&&fe.endShadows(),this.info.autoReset===!0&&this.info.reset();let le=m.opaque,ie=m.transmissive;if(g.setupLights(),ee.isArrayCamera){let de=ee.cameras;if(ie.length>0)for(let Me=0,Se=de.length;Me<Se;Me++)Kc(le,ie,N,de[Me]);T&&Ee.render(N);for(let Me=0,Se=de.length;Me<Se;Me++){let Pe=de[Me];Jc(m,N,Pe,Pe.viewport)}}else ie.length>0&&Kc(le,ie,N,ee),T&&Ee.render(N),Jc(m,N,ee);L!==null&&R===0&&(k.updateMultisampleRenderTarget(L),k.updateRenderTargetMipmap(L)),N.isScene===!0&&N.onAfterRender(M,N,ee),on.resetDefaultState(),I=-1,H=null,y.pop(),y.length>0?(g=y[y.length-1],$===!0&&fe.setGlobalState(M.clippingPlanes,g.state.camera)):g=null,x.pop(),m=x.length>0?x[x.length-1]:null},this.getActiveCubeFace=function(){return S},this.getActiveMipmapLevel=function(){return R},this.getRenderTarget=function(){return L},this.setRenderTargetTextures=function(N,ee,se){let le=F.get(N);le.__autoAllocateDepthBuffer=N.resolveDepthBuffer===!1,le.__autoAllocateDepthBuffer===!1&&(le.__useRenderToTexture=!1),F.get(N.texture).__webglTexture=ee,F.get(N.depthTexture).__webglTexture=le.__autoAllocateDepthBuffer?void 0:se,le.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(N,ee){let se=F.get(N);se.__webglFramebuffer=ee,se.__useDefaultFramebuffer=ee===void 0};let qd=X.createFramebuffer();this.setRenderTarget=function(N,ee=0,se=0){L=N,S=ee,R=se;let le=!0,ie=null,de=!1,Me=!1;if(N){let Se=F.get(N);if(Se.__useDefaultFramebuffer!==void 0)E.bindFramebuffer(X.FRAMEBUFFER,null),le=!1;else if(Se.__webglFramebuffer===void 0)k.setupRenderTarget(N);else if(Se.__hasExternalTextures)k.rebindTextures(N,F.get(N.texture).__webglTexture,F.get(N.depthTexture).__webglTexture);else if(N.depthBuffer){let Ue=N.depthTexture;if(Se.__boundDepthTexture!==Ue){if(Ue!==null&&F.has(Ue)&&(N.width!==Ue.image.width||N.height!==Ue.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");k.setupDepthRenderbuffer(N)}}let Pe=N.texture;(Pe.isData3DTexture||Pe.isDataArrayTexture||Pe.isCompressedArrayTexture)&&(Me=!0);let Le=F.get(N).__webglFramebuffer;N.isWebGLCubeRenderTarget?(ie=Array.isArray(Le[ee])?Le[ee][se]:Le[ee],de=!0):ie=N.samples>0&&k.useMultisampledRTT(N)===!1?F.get(N).__webglMultisampledFramebuffer:Array.isArray(Le)?Le[se]:Le,J.copy(N.viewport),G.copy(N.scissor),te=N.scissorTest}else J.copy(ce).multiplyScalar(K).floor(),G.copy(q).multiplyScalar(K).floor(),te=W;if(se!==0&&(ie=qd),E.bindFramebuffer(X.FRAMEBUFFER,ie)&&le&&E.drawBuffers(N,ie),E.viewport(J),E.scissor(G),E.setScissorTest(te),de){let Se=F.get(N.texture);X.framebufferTexture2D(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_CUBE_MAP_POSITIVE_X+ee,Se.__webglTexture,se)}else if(Me){let Se=ee;for(let Pe=0;Pe<N.textures.length;Pe++){let Le=F.get(N.textures[Pe]);X.framebufferTextureLayer(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0+Pe,Le.__webglTexture,se,Se)}}else if(N!==null&&se!==0){let Se=F.get(N.texture);X.framebufferTexture2D(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,Se.__webglTexture,se)}I=-1},this.readRenderTargetPixels=function(N,ee,se,le,ie,de,Me,Se=0){if(!N||!N.isWebGLRenderTarget)return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Pe=F.get(N).__webglFramebuffer;if(N.isWebGLCubeRenderTarget&&Me!==void 0&&(Pe=Pe[Me]),Pe){E.bindFramebuffer(X.FRAMEBUFFER,Pe);try{let Le=N.textures[Se],Ue=Le.format,De=Le.type;if(!C.textureFormatReadable(Ue))return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");if(!C.textureTypeReadable(De))return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");ee>=0&&ee<=N.width-le&&se>=0&&se<=N.height-ie&&(N.textures.length>1&&X.readBuffer(X.COLOR_ATTACHMENT0+Se),X.readPixels(ee,se,le,ie,ze.convert(Ue),ze.convert(De),de))}finally{let Le=L!==null?F.get(L).__webglFramebuffer:null;E.bindFramebuffer(X.FRAMEBUFFER,Le)}}},this.readRenderTargetPixelsAsync=async function(N,ee,se,le,ie,de,Me,Se=0){if(!N||!N.isWebGLRenderTarget)throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Pe=F.get(N).__webglFramebuffer;if(N.isWebGLCubeRenderTarget&&Me!==void 0&&(Pe=Pe[Me]),Pe){if(ee>=0&&ee<=N.width-le&&se>=0&&se<=N.height-ie){E.bindFramebuffer(X.FRAMEBUFFER,Pe);let Le=N.textures[Se],Ue=Le.format,De=Le.type;if(!C.textureFormatReadable(Ue))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!C.textureTypeReadable(De))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ge=X.createBuffer();X.bindBuffer(X.PIXEL_PACK_BUFFER,Ge),X.bufferData(X.PIXEL_PACK_BUFFER,de.byteLength,X.STREAM_READ),N.textures.length>1&&X.readBuffer(X.COLOR_ATTACHMENT0+Se),X.readPixels(ee,se,le,ie,ze.convert(Ue),ze.convert(De),0);let it=L!==null?F.get(L).__webglFramebuffer:null;E.bindFramebuffer(X.FRAMEBUFFER,it);let ct=X.fenceSync(X.SYNC_GPU_COMMANDS_COMPLETE,0);return X.flush(),await Ru(X,ct,4),X.bindBuffer(X.PIXEL_PACK_BUFFER,Ge),X.getBufferSubData(X.PIXEL_PACK_BUFFER,0,de),X.deleteBuffer(Ge),X.deleteSync(ct),de}throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(N,ee=null,se=0){let le=Math.pow(2,-se),ie=Math.floor(N.image.width*le),de=Math.floor(N.image.height*le),Me=ee!==null?ee.x:0,Se=ee!==null?ee.y:0;k.setTexture2D(N,0),X.copyTexSubImage2D(X.TEXTURE_2D,se,0,0,Me,Se,ie,de),E.unbindTexture()};let Yd=X.createFramebuffer(),Zd=X.createFramebuffer();this.copyTextureToTexture=function(N,ee,se=null,le=null,ie=0,de=null){let Me,Se,Pe,Le,Ue,De,Ge,it,ct;de===null&&(ie!==0?(lr("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),de=ie,ie=0):de=0);let dt=N.isCompressedTexture?N.mipmaps[de]:N.image;if(se!==null)Me=se.max.x-se.min.x,Se=se.max.y-se.min.y,Pe=se.isBox3?se.max.z-se.min.z:1,Le=se.min.x,Ue=se.min.y,De=se.isBox3?se.min.z:0;else{let gn=Math.pow(2,-ie);Me=Math.floor(dt.width*gn),Se=Math.floor(dt.height*gn),Pe=N.isDataArrayTexture?dt.depth:N.isData3DTexture?Math.floor(dt.depth*gn):1,Le=0,Ue=0,De=0}le!==null?(Ge=le.x,it=le.y,ct=le.z):(Ge=0,it=0,ct=0);let rt=ze.convert(ee.format),Xe=ze.convert(ee.type),ot;ee.isData3DTexture?(k.setTexture3D(ee,0),ot=X.TEXTURE_3D):ee.isDataArrayTexture||ee.isCompressedArrayTexture?(k.setTexture2DArray(ee,0),ot=X.TEXTURE_2D_ARRAY):(k.setTexture2D(ee,0),ot=X.TEXTURE_2D),X.pixelStorei(X.UNPACK_FLIP_Y_WEBGL,ee.flipY),X.pixelStorei(X.UNPACK_PREMULTIPLY_ALPHA_WEBGL,ee.premultiplyAlpha),X.pixelStorei(X.UNPACK_ALIGNMENT,ee.unpackAlignment);let Et=X.getParameter(X.UNPACK_ROW_LENGTH),Ve=X.getParameter(X.UNPACK_IMAGE_HEIGHT),Fe=X.getParameter(X.UNPACK_SKIP_PIXELS),ln=X.getParameter(X.UNPACK_SKIP_ROWS),Fo=X.getParameter(X.UNPACK_SKIP_IMAGES);X.pixelStorei(X.UNPACK_ROW_LENGTH,dt.width),X.pixelStorei(X.UNPACK_IMAGE_HEIGHT,dt.height),X.pixelStorei(X.UNPACK_SKIP_PIXELS,Le),X.pixelStorei(X.UNPACK_SKIP_ROWS,Ue),X.pixelStorei(X.UNPACK_SKIP_IMAGES,De);let Ns=N.isDataArrayTexture||N.isData3DTexture,ei=ee.isDataArrayTexture||ee.isData3DTexture;if(N.isDepthTexture){let gn=F.get(N),qi=F.get(ee),Fn=F.get(gn.__renderTarget),Oo=F.get(qi.__renderTarget);E.bindFramebuffer(X.READ_FRAMEBUFFER,Fn.__webglFramebuffer),E.bindFramebuffer(X.DRAW_FRAMEBUFFER,Oo.__webglFramebuffer);for(let Yi=0;Yi<Pe;Yi++)Ns&&(X.framebufferTextureLayer(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,F.get(N).__webglTexture,ie,De+Yi),X.framebufferTextureLayer(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,F.get(ee).__webglTexture,de,ct+Yi)),X.blitFramebuffer(Le,Ue,Me,Se,Ge,it,Me,Se,X.DEPTH_BUFFER_BIT,X.NEAREST);E.bindFramebuffer(X.READ_FRAMEBUFFER,null),E.bindFramebuffer(X.DRAW_FRAMEBUFFER,null)}else if(ie!==0||N.isRenderTargetTexture||F.has(N)){let gn=F.get(N),qi=F.get(ee);E.bindFramebuffer(X.READ_FRAMEBUFFER,Yd),E.bindFramebuffer(X.DRAW_FRAMEBUFFER,Zd);for(let Fn=0;Fn<Pe;Fn++)Ns?X.framebufferTextureLayer(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,gn.__webglTexture,ie,De+Fn):X.framebufferTexture2D(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,gn.__webglTexture,ie),ei?X.framebufferTextureLayer(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,qi.__webglTexture,de,ct+Fn):X.framebufferTexture2D(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,qi.__webglTexture,de),ie!==0?X.blitFramebuffer(Le,Ue,Me,Se,Ge,it,Me,Se,X.COLOR_BUFFER_BIT,X.NEAREST):ei?X.copyTexSubImage3D(ot,de,Ge,it,ct+Fn,Le,Ue,Me,Se):X.copyTexSubImage2D(ot,de,Ge,it,Le,Ue,Me,Se);E.bindFramebuffer(X.READ_FRAMEBUFFER,null),E.bindFramebuffer(X.DRAW_FRAMEBUFFER,null)}else ei?N.isDataTexture||N.isData3DTexture?X.texSubImage3D(ot,de,Ge,it,ct,Me,Se,Pe,rt,Xe,dt.data):ee.isCompressedArrayTexture?X.compressedTexSubImage3D(ot,de,Ge,it,ct,Me,Se,Pe,rt,dt.data):X.texSubImage3D(ot,de,Ge,it,ct,Me,Se,Pe,rt,Xe,dt):N.isDataTexture?X.texSubImage2D(X.TEXTURE_2D,de,Ge,it,Me,Se,rt,Xe,dt.data):N.isCompressedTexture?X.compressedTexSubImage2D(X.TEXTURE_2D,de,Ge,it,dt.width,dt.height,rt,dt.data):X.texSubImage2D(X.TEXTURE_2D,de,Ge,it,Me,Se,rt,Xe,dt);X.pixelStorei(X.UNPACK_ROW_LENGTH,Et),X.pixelStorei(X.UNPACK_IMAGE_HEIGHT,Ve),X.pixelStorei(X.UNPACK_SKIP_PIXELS,Fe),X.pixelStorei(X.UNPACK_SKIP_ROWS,ln),X.pixelStorei(X.UNPACK_SKIP_IMAGES,Fo),de===0&&ee.generateMipmaps&&X.generateMipmap(ot),E.unbindTexture()},this.initRenderTarget=function(N){F.get(N).__webglFramebuffer===void 0&&k.setupRenderTarget(N)},this.initTexture=function(N){N.isCubeTexture?k.setTextureCube(N,0):N.isData3DTexture?k.setTexture3D(N,0):N.isDataArrayTexture||N.isCompressedArrayTexture?k.setTexture2DArray(N,0):k.setTexture2D(N,0),E.unbindTexture()},this.resetState=function(){S=0,R=0,L=null,E.reset(),on.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Wn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Ze._getDrawingBufferColorSpace(e),t.unpackColorSpace=Ze._getUnpackColorSpace()}};var jt=(n,e,t)=>Math.max(e,Math.min(t,n)),xt=(n,e,t)=>n+(e-n)*t;function gi(n,e,t){let i=jt((t-n)/(e-n),0,1);return i*i*(3-2*i)}function ht(n){let e=n>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var xm={hut:{id:"hut",x:-12,z:-34,y:1.51,w:4.8,d:4,unlock:0},library:{id:"library",x:15,z:-64,y:1.62,w:4.8,d:4,unlock:1e3}},A2=Object.values(xm);var _e=Math.PI*2,Oc={},_m=new Dt,Rr=new D,ws=new Dt,hd=new D(0,1,0),ym=new Ut,ud=new Ne,Mm=new D,bm=new D,I2=new D,Bc=new Map;function vi(n){return n&&n.isColor?n:(Bc.has(n)||Bc.set(n,new Ce(n)),Bc.get(n))}function Ie(n,e,t){return vi(n).clone().lerp(vi(e),t)}function en(n,e){return vi(n).clone().multiplyScalar(e)}function kc(n,e=6,t=1){let i=n+":"+e+":"+t;if(!Oc[i]){let r=n==="box"?new Xn(1,1,1):n==="lump"?new xr(1,0):n==="round"?new fr(1,0):new Ii(t,1,1,e);Oc[i]=(r.index?r.toNonIndexed():r).getAttribute("position").array}return Oc[i]}var dd=n=>n?.isBufferAttribute&&!n.isInterleavedBufferAttribute&&n.itemSize===3&&n.array instanceof Float32Array;function Sm(n){let{position:e,normal:t}=n.attributes;if(n.index||!dd(e)||e.count%3!==0||t&&(!dd(t)||t.count!==e.count)){n.computeVertexNormals();return}let i=e.array,r=e.count*3,s=t||new Ct(new Float32Array(r),3),a=s.array;for(let l=0;l<r;l+=9){let c=i[l+6]-i[l+3],o=i[l+7]-i[l+4],h=i[l+8]-i[l+5],d=i[l]-i[l+3],u=i[l+1]-i[l+4],p=i[l+2]-i[l+5],f=Math.fround(o*p-h*u),v=Math.fround(h*d-c*p),m=Math.fround(c*u-o*d),g=1/(Math.sqrt(f*f+v*v+m*m)||1);a[l]=a[l+3]=a[l+6]=f*g,a[l+1]=a[l+4]=a[l+7]=v*g,a[l+2]=a[l+5]=a[l+8]=m*g}s.needsUpdate=!0,t||n.setAttribute("normal",s)}var mt=class{constructor(e=42,t=!1){t||(this.p=[],this.c=[],this.w=[]),this.rand=ht(e)}vertex(e,t,i,r,s=0){this.p.push(e,t,i),this.c.push(r.r,r.g,r.b),this.w.push(s)}tri(e,t,i,r,s=0){let a=vi(r);return this.vertex(e[0],e[1],e[2],a),this.vertex(t[0],t[1],t[2],a),this.vertex(i[0],i[1],i[2],a,s),this}quad(e,t,i,r,s){return this.tri(e,t,i,s),this.tri(e,i,r,s),this}add(e,t,i,r,s,a,l,c,o,h=0,d=0){let u=vi(c),p=o?o.isQuaternion?o:ws.setFromEuler(ym.set(o[0],o[1],o[2])):_m;ud.compose(Mm.set(t,i,r),p,bm.set(s,a,l));let f=ud.elements,v=1;for(let m=0;m<e.length;m+=3){let g=e[m],x=e[m+1],y=e[m+2];m%9===0&&d&&(v=1+d*(this.rand()-.5)),this.p.push(f[0]*g+f[4]*x+f[8]*y+t,f[1]*g+f[5]*x+f[9]*y+i,f[2]*g+f[6]*x+f[10]*y+r),this.c.push(u.r*v,u.g*v,u.b*v),this.w.push(h)}return this}box(e,t,i,r,s,a,l,c){return this.add(kc("box"),e,t,i,r,s,a,l,c)}ell(e,t,i,r,s,a,l,c,o=0,h=!1){return this.add(kc(h?"round":"lump"),e,t,i,r,s,a,l,c,o,.105)}tube(e,t,i,r,s,a,l,c=7,o,h=0){return r<1e-5?this:this.add(kc("tube",c,Math.round(a/r*40)/40),e,t,i,r,s,r,l,o,h,.06)}taperDown(e,t,i,r,s,a,l,c=7,o,h=0){return this.tube(e,t,i,a,s,r,l,c,o,h)}branch(e,t,i,r,s,a=6,l=0){Rr.set(t[0]-e[0],t[1]-e[1],t[2]-e[2]);let c=Rr.length();return c<1e-5?this:(ws.setFromUnitVectors(hd,Rr.normalize()),this.tube((e[0]+t[0])/2,(e[1]+t[1])/2,(e[2]+t[2])/2,i,c,r,s,a,ws,l))}beam(e,t,i,r,s){Rr.set(t[0]-e[0],t[1]-e[1],t[2]-e[2]);let a=Rr.length();return ws.setFromUnitVectors(hd,Rr.normalize()),this.box((e[0]+t[0])/2,(e[1]+t[1])/2,(e[2]+t[2])/2,i,a,r,s,ws)}geometry(){let e=new Ye;return e.setAttribute("position",new Te(this.p,3)),e.setAttribute("color",new Te(this.c,3)),e.setAttribute("sway",new Te(this.w,1)),Sm(e),e.computeBoundingSphere(),e}mesh(e,t,i=!0,r=!0){if(!this.p.length)return null;let s=new Je(this.geometry(),t);return s.castShadow=i,s.receiveShadow=r,e.add(s),s}};var L2=new Ne;var fd="\u300A\u516D\u7956\u5927\u5E08\u6CD5\u5B9D\u575B\u7ECF\u300B\xB7 \u822C\u82E5\u54C1\u7B2C\u4E8C \xB7 \u5B97\u5B9D\u672C\uFF08T48 no. 2008\uFF0C\u7B80\u4F53\u5206\u53E5\uFF09",zc=Object.freeze(["\u8BF4\u901A\u53CA\u5FC3\u901A\uFF0C\u5982\u65E5\u5904\u865A\u7A7A\u3002","\u552F\u4F20\u89C1\u6027\u6CD5\uFF0C\u51FA\u4E16\u7834\u90AA\u5B97\u3002","\u6CD5\u5373\u65E0\u987F\u6E10\uFF0C\u8FF7\u609F\u6709\u8FDF\u75BE\u3002","\u53EA\u6B64\u89C1\u6027\u95E8\uFF0C\u611A\u4EBA\u4E0D\u53EF\u6089\u3002","\u8BF4\u5373\u867D\u4E07\u822C\uFF0C\u5408\u7406\u8FD8\u5F52\u4E00\u3002","\u70E6\u607C\u6697\u5B85\u4E2D\uFF0C\u5E38\u987B\u751F\u6167\u65E5\u3002","\u90AA\u6765\u70E6\u607C\u81F3\uFF0C\u6B63\u6765\u70E6\u607C\u9664\u3002","\u90AA\u6B63\u4FF1\u4E0D\u7528\uFF0C\u6E05\u51C0\u81F3\u65E0\u4F59\u3002","\u83E9\u63D0\u672C\u81EA\u6027\uFF0C\u8D77\u5FC3\u5373\u662F\u5984\u3002","\u51C0\u5FC3\u5728\u5984\u4E2D\uFF0C\u4F46\u6B63\u65E0\u4E09\u969C\u3002","\u4E16\u4EBA\u82E5\u4FEE\u9053\uFF0C\u4E00\u5207\u5C3D\u4E0D\u59A8\u3002","\u5E38\u81EA\u89C1\u5DF1\u8FC7\uFF0C\u4E0E\u9053\u5373\u76F8\u5F53\u3002","\u8272\u7C7B\u81EA\u6709\u9053\uFF0C\u5404\u4E0D\u76F8\u59A8\u607C\u3002","\u79BB\u9053\u522B\u89C5\u9053\uFF0C\u7EC8\u8EAB\u4E0D\u89C1\u9053\u3002","\u6CE2\u6CE2\u5EA6\u4E00\u751F\uFF0C\u5230\u5934\u8FD8\u81EA\u61CA\u3002","\u6B32\u5F97\u89C1\u771F\u9053\uFF0C\u884C\u6B63\u5373\u662F\u9053\u3002","\u81EA\u82E5\u65E0\u9053\u5FC3\uFF0C\u6697\u884C\u4E0D\u89C1\u9053\u3002","\u82E5\u771F\u4FEE\u9053\u4EBA\uFF0C\u4E0D\u89C1\u4E16\u95F4\u8FC7\u3002","\u82E5\u89C1\u4ED6\u4EBA\u975E\uFF0C\u81EA\u975E\u5374\u662F\u5DE6\u3002","\u4ED6\u975E\u6211\u4E0D\u975E\uFF0C\u6211\u975E\u81EA\u6709\u8FC7\u3002","\u4F46\u81EA\u5374\u975E\u5FC3\uFF0C\u6253\u9664\u70E6\u607C\u7834\u3002","\u618E\u7231\u4E0D\u5173\u5FC3\uFF0C\u957F\u4F38\u4E24\u811A\u5367\u3002","\u6B32\u62DF\u5316\u4ED6\u4EBA\uFF0C\u81EA\u987B\u6709\u65B9\u4FBF\u3002","\u52FF\u4EE4\u5F7C\u6709\u7591\uFF0C\u5373\u662F\u81EA\u6027\u73B0\u3002","\u4F5B\u6CD5\u5728\u4E16\u95F4\uFF0C\u4E0D\u79BB\u4E16\u95F4\u89C9\u3002","\u79BB\u4E16\u89C5\u83E9\u63D0\uFF0C\u6070\u5982\u6C42\u5154\u89D2\u3002","\u6B63\u89C1\u540D\u51FA\u4E16\uFF0C\u90AA\u89C1\u662F\u4E16\u95F4\u3002","\u90AA\u6B63\u5C3D\u6253\u5374\uFF0C\u83E9\u63D0\u6027\u5B9B\u7136\u3002","\u6B64\u9882\u662F\u987F\u6559\uFF0C\u4EA6\u540D\u5927\u6CD5\u8239\u3002","\u8FF7\u95FB\u7ECF\u7D2F\u52AB\uFF0C\u609F\u5219\u5239\u90A3\u95F4\u3002"]),In={x:-10.94,y:1.69,z:-4.04,yaw:1.17,w:6.25,h:2.466},md=n=>31.5-n,Gc=34,Tm=n=>[...zc[n]].filter(e=>e!=="\uFF0C"&&e!=="\u3002"),wm="#f6d798",Em="#25423e";function pd(n,e){n.beginPath(),e.forEach(([t,i],r)=>r?n.lineTo(t,i):n.moveTo(t,i)),n.stroke()}function gd(n,e){let t=document.createElement("canvas");t.width=e?2720:1088,t.height=e?1072:429;let i=t.getContext("2d");i.scale(t.width/2720,t.height/1072);let r=ht(71529),s=i.createLinearGradient(0,0,230,1072);s.addColorStop(0,n?"#101824":"#182f36"),s.addColorStop(.34,n?"#142630":"#2a4748"),s.addColorStop(.78,n?"#19313a":"#2e5050"),s.addColorStop(1,"#172f33"),i.fillStyle=s,i.fillRect(0,0,2720,1072);for(let c=0;c<20;c++){let o=120+2460*r(),h=1072*r(),d=i.createRadialGradient(o,h,1,o,h,80+560*r());d.addColorStop(0,c%2?"#bdd5c412":"#120e1816"),d.addColorStop(1,"#19373c00"),i.fillStyle=d,i.fillRect(0,0,2720,1072)}for(let c=0;c<(e?4300:810);c++)i.fillStyle=c%2?"#cee5d11b":"#08090a20",i.fillRect(2720*r(),1072*r(),r()*6,1+r()*1.8);for(let c=0;c<3;c++){i.fillStyle=["#99baaa26","#96b7a428","#15292474"][c],i.beginPath(),i.moveTo(0,1072);for(let o=0;o<=2722;o+=5)i.lineTo(o,934+c*38+45*Math.cos(.007*o-c*8)+17*Math.sin(.026*o+c*.4)+r()*10);i.lineTo(2720,1072),i.closePath(),i.fill()}for(let c of[16,28])i.strokeStyle=c===16?"#ddbc75":"#c19659",i.lineWidth=c===16?3:1.5,i.strokeRect(c,c,2720-2*c,1072-2*c);for(let c of[-1,1])for(let o of[-1,1])i.save(),i.translate(c<0?0:2720,o<0?0:1072),i.scale(-c,-o),i.lineWidth=3,i.strokeStyle="#f7d896",pd(i,[[28,125],[60,125],[60,79],[28,79],[28,102],[92,102],[92,52],[43,52],[43,28],[134,28]]),i.restore();for(let c=0;c<2;c++){let o=c?350:2370,h=i.createRadialGradient(o,660,0,o,660,480);h.addColorStop(0,n?"#e58d2933":"#bf93511f"),h.addColorStop(1,"#d4a85900"),i.fillStyle=h,i.fillRect(0,0,2720,1072)}for(let c=0;c<=30;c++)i.strokeStyle=c%2?"#f3d3901a":"#f3d39038",i.lineWidth=c%2?1:1.8,pd(i,[[160+c*80,112],[160+c*80,947]]);i.textAlign="center",i.textBaseline="middle";let a=(c,o,h,d,u=wm,p=!1)=>{i.font=(p?"bold ":"")+d+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif',i.fillStyle="#0c191c",i.fillText(c,o+1.5,h-2.4),i.fillStyle=u,i.fillText(c,o,h)};for(let c=0;c<30;c++){let o=md(c)*80;Tm(c).forEach((d,u)=>a(d,o,159+79*u+(u>=5?40:0),67,n?"#ffdf97":"#ffe9b1",!0)),i.fillStyle="#cd9453",i.beginPath(),i.arc(o,535,3.2,0,_e),i.fill()}[..."\u822C\u82E5\u54C1"].forEach((c,o)=>a(c,2620,162+o*59,48,"#e4c58e")),[..."\u65E0\u76F8\u9882"].forEach((c,o)=>a(c,2620,430+o*116,91,"#ffdf93",!0)),[..."\u516D\u7956\u6CD5\u5B9D\u575B\u7ECF"].forEach((c,o)=>a(c,95,348+o*61,45,"#e9d0a0")),i.fillStyle="#bd4933",i.fillRect(65,828,70,101),i.strokeStyle="#f2bf87",i.strokeRect(68,831,64,95),i.fillStyle="#ffe6c0",i.font="bold 40px KaiTi,STKaiti,serif",i.fillText("\u677E",100,861),i.fillText("\u6708",100,904);let l=new Nt(t);return l.colorSpace=et,l.anisotropy=4,l}function Vc(n,e){if(!n.wall||!e||n.wall.userData.sharp)return;let t=n.wall,i=t.material.map;t.material.map=gd(t.userData.night,!0),t.userData.sharp=!0,i.dispose()}function bo(n,e,t=!1){if(!n?.highlight)return;let i=n.highlight;i.visible=Number.isInteger(e)&&e>=0&&e<30,i.visible&&(i.position.x=(md(e)/Gc-.5)*In.w,i.material.blending=t?Fi:Qt,i.material.opacity=t?1:.34,i.material.color.set(t?"#965338":"#ffaf39"))}function vd(n,e,t){if(!n?.wall)return null;let i=e.intersectObject(n.wall,!1)[0];if(!i||!i.uv)return null;let r=31-Math.floor(i.uv.x*Gc);return t&&r>=0&&r<30?"verse:"+r:"wall"}function xd(n,e,t){let{x:i,y:r,z:s,yaw:a,w:l,h:c}=In,o=new Yt,h=new mt(7821),d=new mt(921);o.name="PrajnaCourt",o.position.set(i,0,s),o.rotation.y=a;let u="#c28f46",p="#aaa190",f="#294551",v="#733425";h.box(0,.13,0,l+.91,.37,1.15,"#635e54"),h.box(0,.319,0,l+.75,.125,.83,p),h.box(0,r,-.078,l+.6,c+.3,.47,"#d7c8aa"),h.box(0,r,.144,l+.23,c+.17,.104,"#a48347"),h.box(0,r,.193,l+.18,c+.129,.053,Em),h.box(0,r+c*.5+.154,0,l+.82,.16,.65,v);let m=new Je(new ut(l,c),new st({map:gd(e,!1),toneMapped:!1}));m.name="PrajnaInscription",m.position.set(0,r,.224),m.userData.night=e,o.add(m),n.wall=m;let g=new Je(new ut(l/Gc*.965,c*.795),new st({color:"#ffaf39",transparent:!0,opacity:.34,depthWrite:!1,blending:Qt,toneMapped:!1}));g.position.set(0,r,.228),g.visible=!1,o.add(g),n.highlight=g;let x=c/2+r+.29;for(let M of[-1,1]){let A=M*(l/2+.294);h.box(A,1.63,0,.277,3.01,.55,v);for(let I of[.32,.59,2.846,3])h.box(A,I,0,.346,.108,.625,I===.32?p:u);h.box(A,1.722,.28,.028,2.16,.022,u),h.box(A,.385,0,.519,.41,.76,"#847869"),h.box(A,3.136,0,.631,.21,.845,f);let S=A+M*.36;h.tube(S,.658,.375,.104,1.392,.068,"#4e4538",8),h.tube(S,1.374,.375,.218,.1,.212,u,8),d.tube(S,1.6,.375,.146,.384,.16,e?"#ffd075":"#ffebb1",8),h.tube(S,1.88,.375,.308,.21,.047,f,8),h.ell(S,2.023,.375,.054,.103,.054,u);for(let I=0;I<4;I++)h.tube(S+.16*Math.cos(I*_e/4),1.617,.375+.16*Math.sin(I*_e/4),.018,.46,.018,v,4);n.glows.push([i+S*Math.cos(a)+.375*Math.sin(a),1.6,s-S*Math.sin(a)+.375*Math.cos(a),1.1]);let R=(I,H)=>[I*(l/2+.62),x+.35*(1-H)+Math.pow(I,6)*(.176+H*.14),M*H*.7],L=t?32:58;for(let I=0;I<L;I++){let H=I/L*2-1,J=(I+1)/L*2-1;h.quad(R(H,0),R(H,1),R(J,1),R(J,0),en(f,1+.13*(I%2))),h.branch(R(H,0),R(H,1),.049,.055,"#456271",5),h.beam(R(H,1),R(J,1),.106,.115,f)}}h.box(0,x+.388,0,l+1.24,.136,.135,f);for(let M of[-1,1]){let A=M*(l/2+.619);h.ell(A,x+.525,0,.144,.18,.117,f),h.ell(A,x+.703,0,.065,.073,.065,u)}let y=h.mesh(o,new kt({vertexColors:!0,side:tt}),!t,!0);y.name="PrajnaScreen",d.mesh(o,new st({vertexColors:!0}),!1,!1),n.scene.add(o),o.updateMatrixWorld(!0),n.anchors.court=[-5.74,1.57,-.43,1.41]}var _d="\u300A\u4F20\u4E60\u5F55\u300B\u5377\u4E2D \xB7 \u7B54\u9646\u539F\u9759\u4E66\uFF08\u53C8\uFF09",xi=["\u4E50\u662F\u5FC3\u4E4B\u672C\u4F53\uFF0C\u867D\u4E0D\u540C\u4E8E\u4E03\u60C5\u4E4B\u4E50\uFF0C\u800C\u4EA6\u4E0D\u5916\u4E8E\u4E03\u60C5\u4E4B\u4E50\u3002","\u867D\u5219\u5723\u8D24\u522B\u6709\u771F\u4E50\uFF0C\u800C\u4EA6\u5E38\u4EBA\u4E4B\u6240\u540C\u6709\uFF0C","\u4F46\u5E38\u4EBA\u6709\u4E4B\u800C\u4E0D\u81EA\u77E5\uFF0C\u53CD\u81EA\u6C42\u8BB8\u591A\u5FE7\u82E6\uFF0C\u81EA\u52A0\u8FF7\u5F03\u3002","\u867D\u5728\u5FE7\u82E6\u8FF7\u5F03\u4E4B\u4E2D\uFF0C\u800C\u6B64\u4E50\u53C8\u672A\u5C1D\u4E0D\u5B58\uFF0C","\u4F46\u4E00\u5FF5\u5F00\u660E\uFF0C\u53CD\u8EAB\u800C\u8BDA\uFF0C\u5219\u5373\u6B64\u800C\u5728\u77E3\u3002","\u6BCF\u4E0E\u539F\u9759\u8BBA\uFF0C\u65E0\u975E\u6B64\u610F\uFF0C\u800C\u539F\u9759\u5C1A\u6709\u201C\u4F55\u9053\u53EF\u5F97\u201D\u4E4B\u95EE\uFF0C","\u662F\u72B9\u672A\u514D\u4E8E\u9A91\u9A74\u89C5\u9A74\u4E4B\u853D\u4E5F\u3002"],yd=["Joy is the very nature of the heart. It differs from joy as one of the seven emotions, yet is never apart from it.","Even the distinctive joy of the sages belongs to ordinary people too.","We possess it unawares. We go in search of worries and troubles, bewildering ourselves and setting joy aside.","Even in the midst of worry, confusion and neglect, this joy has never been absent.","When a single thought grows clear and we turn inward in sincerity, joy is here, in this very moment.","This is what I have always meant in speaking with you, Yuanjing. Yet you still ask how this joy can be attained.","That is rather like searching for a donkey while riding on its back."],Pr=[[],[],[{zh:"\u7136\u800C\uFF0C\u4E00\u5207\u5353\u8D8A\u4E4B\u4E8B\uFF0C\u7686\u5982\u5176\u7F55\u89C1\u4E00\u822C\u8270\u96BE\u3002",en:"But all things excellent are as difficult as they are rare.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u4E94\u90E8 \xB7 \u547D\u9898\u56DB\u5341\u4E8C\u9644\u91CA",sourceEn:"Ethics \xB7 V, 42, Note",folio:"V \xB7 XLII"},{zh:"\u4E07\u7269\u5C31\u5176\u81EA\u8EAB\u800C\u8A00\uFF0C\u90FD\u529B\u6C42\u7EF4\u6301\u81EA\u8EAB\u7684\u5B58\u5728\u3002",en:"Everything, in so far as it is in itself, endeavours to persist in its own being.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u4E09\u90E8 \xB7 \u547D\u9898\u516D",sourceEn:"Ethics \xB7 III, 6",folio:"III \xB7 VI"},{zh:"\u81EA\u7531\u7684\u4EBA\u6700\u5C11\u60F3\u5230\u6B7B\u3002\u4ED6\u7684\u667A\u6167\u5728\u4E8E\u6C89\u601D\u751F\u547D\uFF0C\u800C\u975E\u6B7B\u4EA1\u3002",en:"A free man thinks of death least of all things; and his wisdom is a meditation not of death but of life.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u56DB\u90E8 \xB7 \u547D\u9898\u516D\u5341\u4E03",sourceEn:"Ethics \xB7 IV, 67",folio:"IV \xB7 LXVII"}],[{zh:"\u4E16\u4E0A\u53EF\u6709\u4E00\u79CD\u77E5\u8BC6\uFF0C\u786E\u51FF\u5230\u4EFB\u4F55\u7406\u6027\u7684\u4EBA\u90FD\u65E0\u6CD5\u6000\u7591\uFF1F",en:"Is there any knowledge in the world which is so certain that no reasonable man could doubt it?",source:"\u300A\u54F2\u5B66\u95EE\u9898\u300B\u7B2C\u4E00\u7AE0 \xB7 \u8868\u8C61\u4E0E\u5B9E\u5728",sourceEn:"The Problems of Philosophy \xB7 I",folio:"I / 1912"},{zh:"\u54F2\u5B66\u7684\u4EF7\u503C\uFF0C\u5176\u5B9E\u5927\u534A\u5C31\u5728\u5B83\u7684\u4E0D\u786E\u5B9A\u6027\u4E4B\u4E2D\u3002",en:"The value of philosophy is, in fact, to be sought largely in its very uncertainty.",source:"\u300A\u54F2\u5B66\u95EE\u9898\u300B\u7B2C\u5341\u4E94\u7AE0 \xB7 \u54F2\u5B66\u7684\u4EF7\u503C",sourceEn:"The Problems of Philosophy \xB7 XV",folio:"XV / 1912"},{zh:"\u82E5\u80FD\u6070\u5F53\u5730\u770B\u5F85\u6570\u5B66\uFF0C\u4FBF\u4F1A\u53D1\u73B0\u5B83\u65E2\u6709\u771F\u7406\uFF0C\u4E5F\u6709\u81F3\u9AD8\u7684\u7F8E\u2026\u2026",en:"Mathematics, rightly viewed, possesses not only truth, but supreme beauty\u2026",source:"\u300A\u795E\u79D8\u4E3B\u4E49\u4E0E\u903B\u8F91\u300B\xB7 \u3008\u6570\u5B66\u7814\u7A76\u3009\u8282\u9009",sourceEn:"Mysticism and Logic \xB7 The Study of Mathematics (excerpt)",folio:"MATH / IV"}],[{zh:"\u2026\u2026\u6211\u5934\u9876\u7684\u661F\u7A7A\u4E0E\u6211\u5FC3\u4E2D\u7684\u9053\u5FB7\u6CD5\u5219\u3002",en:"\u2026the starry sky above me and the moral law within me.",de:"\u2026 der bestirnte Himmel \xFCber mir und das moralische Gesetz in mir.",source:"\u300A\u5B9E\u8DF5\u7406\u6027\u6279\u5224\u300B\u7ED3\u8BED \xB7 AA 5:161",sourceEn:"Critique of Practical Reason \xB7 AA 5:161",folio:"V \xB7 161"},{zh:"\u8981\u6709\u52C7\u6C14\u8FD0\u7528\u4F60\u81EA\u5DF1\u7684\u7406\u667A\uFF01",en:"Have the courage to use your own understanding!",de:"Habe Muth dich deines eigenen Verstandes zu bedienen!",source:"\u300A\u7B54\u590D\u8FD9\u4E2A\u95EE\u9898\uFF1A\u4EC0\u4E48\u662F\u542F\u8499\uFF1F\u300B\xB7 AA 8:35",sourceEn:"What Is Enlightenment? \xB7 AA 8:35",folio:"VIII \xB7 35"},{zh:"\u2026\u2026\u59CB\u7EC8\u4E5F\u628A\u4EBA\u6027\u5F53\u4F5C\u76EE\u7684\uFF0C\u7EDD\u4E0D\u53EA\u5F53\u4F5C\u624B\u6BB5\u3002",en:"\u2026always treat humanity as an end at the same time, never merely as a means.",de:"\u2026 jederzeit zugleich als Zweck, niemals blo\xDF als Mittel \u2026",source:"\u300A\u9053\u5FB7\u5F62\u800C\u4E0A\u5B66\u5960\u57FA\u300B\u7B2C\u4E8C\u7AE0 \xB7 AA 4:429",sourceEn:"Groundwork of the Metaphysics of Morals \xB7 AA 4:429",folio:"IV \xB7 429"}]];var As={\u9879\u76EE\u7EAA\u5FF5\u6797:"Project grove",\u6A31\u6E7E\u7EAA\u5FF5\u6797:"Cherry bay",\u7AF9\u6D77\u7EAA\u5FF5\u6797:"Bamboo grove",\u9879\u76EE\u7EAA\u5FF5\u6797\u9009\u9879:"Project grove options",\u5F53\u524D\u8303\u56F4:"Selection",\u4E0A\u4E00\u7247:"Previous grove",\u4E0B\u4E00\u7247:"Next grove",\u9009\u62E9\u539F\u6811:"Select an original tree",\u5B9A\u4F4D\u539F\u6811:"Visit original",\u56DE\u5230\u51FA\u53D1\u70B9:"Return to start",\u672A\u6765\u6797\u5730:"Future grove",\u6CBF\u6865\u6F2B\u6E38:"Guided stroll",\u672A\u6765\u6797\u5730\u4E0A\u7A7A:"Above the grove",\u6E21\u6D77\u6808\u6865:"Garden pier",\u613F\u666F\u5C71:"Summit",\u65F6\u5149\u56DE\u5ECA:"Time walk","F \u964D\u843D \xB7 J \u8DEF\u7EBF":"F Land \xB7 J Routes","E \u4E92\u52A8 \xB7 J \u8DEF\u7EBF":"E Explore \xB7 J Routes",\u7A7F\u8D8A\u5165\u5C9B:"Warp to island",\u4ECE\u7801\u5934\u6B65\u884C:"Start at pier",\u8FD1\u666F\u6D4F\u89C8:"Inspect garden","\u4ECE\u6D77\u6EE8\u7801\u5934\u6CBF\u6865\u6B65\u884C\uFF0C\u6216\u98DE\u62B5\u82D7\u5703\u6309 F \u964D\u843D\u3002\u9760\u8FD1\u76C6\u683D\u3001\u4E66\u684C\u548C\u65F6\u5149\u6865\u6309 E\u3002":"Follow the pier or fly above the nursery and land with F. Press E by pots, the desk or the time bridge.","\u68EE\u65F6 \xB7 \u6797\u95F4\u6F2B\u6B65":"Forestime \xB7 Forest walk","\u4E09\u7EF4\u6797\u5730\uFF0CWASD \u884C\u8D70\uFF0C\u62D6\u52A8\u8F6C\u5411\uFF0CE \u4E92\u52A8":"3D forest. Move with WASD, drag to turn, press E to interact",\u67E5\u770B\u5F00\u653E\u4E16\u754C\u4E0E\u6797\u5F84\u5730\u56FE:"Open the trail map",\u6797\u5F84\u4E0E\u5F00\u653E\u4E16\u754C\u5730\u56FE:"Forest map and trail",\u6797\u95F4\u6F2B\u6B65:"Forest walk",\u6B63\u5728\u8D70\u8FDB\u6797\u5730:"Entering the forest\u2026",\u6210\u719F\u6797\u5730\u9884\u89C8:"Mature forest preview",\u8FD4\u56DE\u6211\u7684\u6797\u5730:"My forest",\u6682\u505C\u4F11\u606F:"Pause break","\u672C\u6B21\u4F11\u606F\u52A0 5 \u5206\u949F":"Extend this break by five minutes","+5 \u5206":"+5 min",\u666E\u901A\u4F11\u606F:"Rest screen","\u56DE\u5230\u8FDB\u5165\u9759\u8D4F\u524D\u7684\u4F4D\u7F6E  Esc":"Return to where you were \xB7 Esc",\u7EE7\u7EED\u63A2\u7D22:"Keep exploring",\u4F11\u606F\u5FEB\u6377\u53BB\u5411:"Break shortcuts","\u5750\u5230\u7A97\u8FB9\u5B89\u9759\u770B\u666F\uFF0C\u4FDD\u7559\u4F11\u606F\u65F6\u949F":"Watch from the window without changing the clock",\u7A97\u8FB9\u9759\u8D4F:"Window seat","\u6CBF\u6797\u5F84\u77ED\u6E38\uFF0C\u4FDD\u7559\u5F53\u524D\u4F11\u606F\u65F6\u957F":"Follow the trail on this break",\u6797\u5F84\u77ED\u6E38:"Trail tour",\u56DE\u5230\u4E0A\u6B21\u6536\u85CF\u7684\u4F4D\u7F6E:"Return to your saved viewpoint",\u56DE\u5230\u6536\u85CF:"Go back",\u628A\u5F53\u524D\u4F4D\u7F6E\u8BBE\u4E3A\u4E0B\u6B21\u4F11\u606F\u7684\u6536\u85CF\u89C6\u89D2:"Save this view for future breaks",\u6536\u85CF\u6B64\u5904:"Save view",\u5C71\u8C37\u7ED8\u5377\u5927\u5730\u56FE:"Valley map","\u5C71\u8C37\u7ED8\u5377\u4E0E\u98CE\u94C3\u4F20\u9001  M":"Map and fast travel \xB7 M",\u7ED8\u5377:"Map",\u9879\u76EE\u68EE\u6797\u4E0E\u65F6\u5149\u56DE\u770B:"Projects and history",\u9879\u76EE\u68EE\u6797\u4E0E\u65F6\u5149\u56DE\u6EAF:"Projects and time travel",\u56DE\u770B:"History",\u968F\u8EAB\u884C\u56CA:"Backpack","\u5C55\u5F00\u6216\u6536\u8D77\u968F\u8EAB\u884C\u56CA\u9053\u5177\uFF081~6 \u968F\u65F6\u53EF\u7528\uFF09":"Show or hide your backpack \xB7 1\u20136",\u884C\u56CA:"Pack",\u66F4\u591A\u529F\u80FD:"More tools",\u66F4\u591A\u6F2B\u6B65\u529F\u80FD:"More tools for your walk",\u66F4\u591A:"More",\u5730\u70B9\u4E0E\u6F2B\u6B65\u5DE5\u5177:"Places and tools",\u8FDB\u5165\u6728\u5C4B:"Enter cabin","\u6728\u5C4B \xB7 \u7089\u8FB9\u5C0F\u61A9\u3001\u5E03\u7F6E\u4E0E\u4E66\u684C  B":"Hearth, d\xE9cor and desk \xB7 B",\u6728\u5C4B:"Cabin",\u76F4\u8FBE\u4E34\u6C34\u4E66\u9662:"Go to the waterside academy","\u4E66\u9662 \xB7 \u4E34\u6C34\u89C2\u666F\u4E0E\u6E29\u4E60":"Read by the water and review cards",\u4E66\u9662:"Academy",\u68EE\u6797\u65C5\u4EBA:"Forest traveller",\u81EA\u5B9A\u4E49\u65C5\u4EBA:"Customize traveller",\u65C5\u4EBA:"Traveller",\u79CD\u6811\u65E5\u5386:"Tree calendar",\u8DB3\u8FF9:"Trail",\u6210\u957F\u6536\u85CF:"Collection","\u6210\u957F\u6536\u85CF  G":"Collection \xB7 G",\u6210\u957F:"Growth",\u81EA\u52A8\u8FD0\u955C:"Scenic tours","7 \u6761\u81EA\u52A8\u8FD0\u955C\u8DEF\u7EBF\uFF08\u542B\u5C71\u6D77\u5168\u666F\u5DE1\u6E38\uFF09":"Seven camera routes, including the grand tour",\u8FD0\u955C:"Tours","\u540C\u666F\u56DB\u5B63 \xB7 \u6536\u85CF\u673A\u4F4D\u548C\u5E76\u6392\u5BF9\u6BD4":"Save viewpoints and compare seasons",\u540C\u666F\u56DB\u5B63:"Seasons",\u5DE5\u4F5C\u6811\u901A\u5411\u4E94\u5904\u5C45\u6240:"Follow your focus trees to five retreats",\u6797\u95F4\u95EE\u9053:"Forest Dialogues",\u4F11\u606F\u65F6\u53EF\u4FEE\u6539\u4ECA\u5929\u7684\u5DE5\u4F5C\u6807\u7B7E:"Update today\u2019s work tags during a break",\u4ECA\u65E5\u6811\u724C:"Today\u2019s trees",\u573A\u666F\u8BBE\u7F6E:"Scene settings","\u5B63\u8282\u3001\u5149\u7167\u4E0E\u753B\u8D28":"Season, light and quality",\u5149\u666F:"Scene",\u73AF\u5883\u97F3:"Ambient sounds",\u58F0\u97F3:"Sound",\u6F2B\u6B65\u8BF4\u660E:"Walk controls",\u5E2E\u52A9:"Help",\u9000\u51FA\u6F2B\u6B65:"Leave forest","\u9000\u51FA\u6F2B\u6B65  Esc":"Leave forest \xB7 Esc","WASD \u79FB\u52A8\u3000\xB7\u3000\u62D6\u52A8\u8F6C\u5411\u3000\xB7\u3000F \u8D77\u98DE\u3000\xB7\u3000V \u5207\u89C6\u89D2":"WASD to move \xB7 Drag to turn \xB7 F to fly \xB7 V for camera","WASD \u79FB\u52A8\u3000\xB7\u3000Shift \u5954\u8DD1\u3000\xB7\u3000\u62D6\u52A8\u8F6C\u5411\u3000\xB7\u3000F \u8D77\u98DE\u3000\xB7\u3000V \u5207\u89C6\u89D2":"WASD to move \xB7 Shift to run \xB7 Drag to turn \xB7 F to fly \xB7 V for camera","WASD \u98DE\u884C\u3000\xB7\u3000Shift \u52A0\u901F\u3000\xB7\u3000\u7A7A\u683C / C \u5347\u964D\u3000\xB7\u3000[ / ] \u6362\u6A21\u5F0F\u3000\xB7\u3000F \u964D\u843D":"WASD to fly \xB7 Shift to boost \xB7 Space / C altitude \xB7 [ / ] mode \xB7 F to land",\u5954\u8DD1:"Run",\u52A0\u901F:"Boost","WASD \u79FB\u52A8\u3000\xB7\u3000Shift \u5954\u8DD1\u3000\xB7\u3000M \u7ED8\u5377\u3000\xB7\u3000F \u8D77\u98DE":"WASD to move \xB7 Shift to run \xB7 M for map \xB7 F to fly","\u52A0\u901F\u5DF2\u5F00\u542F \xB7 WASD \u79FB\u52A8 \xB7 \u6309 N \u6062\u590D":"Fast movement on \xB7 WASD to move \xB7 N to reset",\u5DF2\u6062\u590D\u5E38\u901F:"Normal speed","\u6F14\u594F\u4E2D \xB7 Esc/4 \u6536\u8D77\u6062\u590D V/B":"Playing \xB7 Esc or 4 to put away","Z \u5BAB":"Z Do","X \u5546":"X Re","C \u89D2":"C Mi","V \u5FB5":"V Sol","B \u7FBD":"B La",\u5C0F\u8C03:"Tune","\u6696\u5149\u624B\u63D0\u706F  1":"Lantern \xB7 1",\u63D0\u706F:"Lantern","\u5BFB\u5149\u6E05\u98CE\u7F57\u76D8  2":"Trail compass \xB7 2",\u7F57\u76D8:"Compass","\u968F\u8EAB\u89C2\u666F\u955C  3":"Spyglass \xB7 3",\u89C2\u666F\u955C:"Spyglass","\u6797\u95F4\u9676\u7B1B  4":"Ocarina \xB7 4",\u9676\u7B1B:"Ocarina","\u6298\u7EB8\u6ED1\u7FD4\u673A  5":"Paper glider \xB7 5",\u7EB8\u98DE\u673A:"Glider","\u968F\u5730\u8336\u5E2D  6":"Tea anywhere \xB7 6",\u8336\u5E2D:"Tea",\u5728\u6B64\u5B89\u653E\u5F52\u9014\u98CE\u94C3\u4F20\u9001\u70B9:"Set a fast travel chime here",\u5F52\u9014\u94C3:"Chime",\u65C5\u4EBA\u6797\u95F4\u52A8\u4F5C:"Traveller gestures",\u8E72\u4E0B\u89C2\u5BDF\u82B1\u8349:"Look closely at flowers",\u8E72\u5BDF:"Crouch",\u5728\u8349\u5730\u653E\u677E\u5C0F\u5750:"Rest on the grass",\u8349\u5730\u5750:"Sit down",\u9760\u6811\u9759\u8BFB\u5C0F\u4E66:"Read beside a tree",\u9760\u6811\u8BFB:"Read",\u54C1\u6E29\u8336\u8212\u5C55\u7B4B\u9AA8:"Stretch and sip",\u559D\u8336:"Tea",\u8F7B\u629A\u5C0F\u732B\u6216\u5C0F\u9E7F:"Pet a cat or deer",\u629A\u6478:"Pet",\u62FE\u8D77\u4E00\u7247\u843D\u53F6\u82B1\u74E3:"Pick up a leaf",\u62FE\u53F6:"Gather",\u4E34\u5D16\u8FCE\u98CE\u8FDC\u773A:"Look into the distance",\u773A\u671B:"Look out",\u81EA\u7531\u884C\u8D70:"Walk",\u81EA\u52A8\u6F2B\u6B65:"Auto walk",\u9759\u5750:"Sit","\u65C5\u4EBA\u6797\u95F4\u52A8\u4F5C\uFF08X\uFF09":"Traveller gestures \xB7 X",\u52A8\u4F5C:"Gestures","\u8D77\u98DE\u3000F":"Take off \xB7 F",\u5C55\u7FFC\u8D77\u98DE:"Take off",\u98DE\u884C\u6A21\u5F0F:"Flight mode","\u81EA\u7531\u98DE\u884C\uFF08[ / ] \u5207\u6362\u6A21\u5F0F\uFF09":"Free flight \xB7 [ / ] to switch",\u81EA\u7531:"Free","\u6ED1\u7FD4\u98DE\u884C\uFF08[ / ] \u5207\u6362\u6A21\u5F0F\uFF09":"Glide \xB7 [ / ] to switch",\u6ED1\u7FD4:"Glide","\u5FA1\u98CE\u4E0E\u4E0A\u5347\u6C14\u6D41\uFF08[ / ] \u5207\u6362\u6A21\u5F0F\uFF09":"Ride an updraft \xB7 [ / ] to switch",\u5FA1\u98CE:"Wind","\u9752\u7389\u98DE\u5251\u5FA1\u98CE\uFF08[ / ] \u5207\u6362\u6A21\u5F0F\uFF09":"Ride a jade sword \xB7 [ / ] to switch",\u5FA1\u5251:"Sword","\u81EA\u52A8\u5DE1\u6E38 / \u5DE1\u822A\uFF08P\uFF09":"Cruise \xB7 P",\u5DE1\u6E38:"Cruise","\u659C\u4FEF\u89C6\u6D4F\u89C8\u6797\u5730\u4E0E\u6811\u79CD\u3000U":"Look down at your forest \xB7 U",\u659C\u4FEF\u89C6:"Tilt","\u5782\u76F4\u4FEF\u77B0\u4E0E\u8DDF\u62CD\u3000O":"Top view \xB7 O",\u4FEF\u77B0:"Above",\u7A7A\u683C\u4E0A\u5347:"Space to rise",\u5347\u9AD8:"Up","C \u964D\u4F4E":"C to descend",\u964D\u4F4E:"Down",\u5BFB\u5149:"Find light","\u964D\u843D\u3000F":"Land \xB7 F",\u964D\u843D:"Land",\u7089\u8FB9\u5C0F\u61A9:"Fireside",\u7A97\u8FB9\u770B\u666F:"Window seat",\u56DE\u5230\u6797\u95F4:"Outside","\u6309\u4EFB\u610F\u952E / Esc \u7ED3\u675F\u8FD0\u955C":"Press any key to end the tour",\u7ED3\u675F\u8FD0\u955C:"End tour","\u70B9\u51FB\u6253\u5F00\u5C71\u8C37\u7ED8\u5377\u5927\u5730\u56FE  M":"Open the valley map \xB7 M",\u5C71\u8C37\u5C0F\u5730\u56FE:"Minimap",\u6797\u95F4\u660E\u4FE1\u7247:"Postcard","\u751F\u6210\u6797\u95F4\u660E\u4FE1\u7247\uFF08\u9ED8\u8BA4\u4EC5\u542B\u65E5\u671F\u4E0E\u5149\u666F\uFF0C\u53EF\u5728\u300C\u5149\u666F\u300D\u8C03\u6574\u5B57\u6BB5\uFF09\u3000Shift+K":"Make a forest postcard \xB7 Shift+K",\u6797\u95F4\u7559\u5F71:"Photo","\u4FDD\u5B58\u65E0\u754C\u9762\u7684\u6797\u95F4\u7559\u5F71\u3000K":"Capture a clean photo \xB7 K",\u9690\u85CF\u754C\u9762:"Hide controls","\u9690\u85CF\u754C\u9762  H":"Hide controls \xB7 H",\u663E\u793A\u754C\u9762:"Show controls","\u68EE\u65F6\u5C71\u8C37\u7ED8\u5377 \xB7 \u5F00\u653E\u4E16\u754C":"Forestime Valley","\u70B9\u6570\u5B57\u5C55\u5F00\u9644\u8FD1\u5730\u70B9 \xB7 \u6EDA\u8F6E\u7F29\u653E \xB7 \u53CC\u51FB\u5355\u4E2A\u5730\u6807\u4F20\u9001":"Select a cluster \xB7 Scroll to zoom \xB7 Double-click to travel","\u7528\u952E\u76D8\u6D4F\u89C8\u5168\u90E8\u533A\u57DF\u5730\u6807\u3001\u79D8\u5883\u3001\u4FE1\u6807\u4E0E\u65E5\u671F":"Browse places, chimes and dates with the keyboard",\u5217\u8868:"List",\u7ACB\u5F52\u9014\u94C3:"Set chime",\u5C45\u4E2D\u65C5\u4EBA:"Center","\u76F4\u8FBE\u5E7D\u6DF1\u7AF9\u6D77 \xB7 \u4E34\u6C34\u4E66\u9662":"Go to the bamboo academy",\u76F4\u8FBE\u4E66\u9662:"Academy",\u5173\u95ED\u7ED8\u5377:"Close map",\u5730\u70B9\u7B5B\u9009:"Filter places",\u5168\u90E8:"All",\u6CBB\u6108:"Calm",\u7F8E\u4E3D:"Beauty",\u58EE\u89C2:"Epic",\u68A6\u5E7B:"Dream",\u4FE1\u6807:"Chimes",\u6309\u65E5\u671F\u5B9A\u4F4D\u6797\u5F84:"Find a date",\u5B9A\u4F4D\u5230\u6240\u9009\u65E5\u671F:"Locate this day",\u5B9A\u4F4D:"Go",\u8FDB\u5165\u53E6\u4E00\u7247\u5929\u5730\u6216\u5B89\u88C5\u793E\u533A\u5730\u56FE:"Visit another world or install a community map","\u2727 \u7A7F\u8D8A\u5F02\u5883":"\u2727 Other worlds","\u5FAA\u7740\u5DE5\u4F5C\u6811\uFF0C\u62DC\u8BBF\u4E94\u4F4D\u601D\u60F3\u5BB6":"Visit five thinkers on your trails",\u5411\u5DE6\u6EDA\u52A8\u533A\u57DF:"Scroll left",\u5341\u5927\u5F00\u653E\u4E16\u754C\u533A\u57DF\u5FEB\u6377\u8DF3\u8F6C:"World regions",\u5168\u89C8:"Overview",\u6668\u66E6\u5C71\u8C37:"Dawn Valley",\u6A31\u82B1\u6E56\u7554:"Cherry Lake",\u5E7D\u6DF1\u7AF9\u6D77:"Bamboo Grove",\u91D1\u79CB\u9AD8\u539F:"Amber Hills",\u96EA\u5C71\u6E29\u6CC9:"Snow Springs",\u6D77\u6EE8\u5C0F\u9547:"Coastal Town",\u8424\u706B\u6E7F\u5730:"Firefly Marsh",\u4E91\u4E0A\u7FA4\u5C9B:"Cloud Isles",\u5730\u4E0B\u4E16\u754C:"Underground",\u53E4\u8001\u9057\u8FF9:"Old Ruins",\u5411\u53F3\u6EDA\u52A8\u533A\u57DF:"Scroll right","\u5730\u56FE\u4E2D\u7684\u6570\u5B57\u8868\u793A\u9644\u8FD1\u5730\u70B9\u6570\u3002\u6309\u65B9\u5411\u952E\u9010\u4E2A\u9009\u62E9\uFF0C\u56DE\u8F66\u67E5\u770B\u64CD\u4F5C":"Numbers group nearby locations. Use arrows to select and Enter to inspect.",\u952E\u76D8\u5730\u70B9\u5217\u8868:"Keyboard list",\u6536\u8D77\u9762\u677F:"Close panel","\u6B63\u5728\u51C6\u5907\u5C0F\u8DEF\u548C\u6811\u6728\u2026":"Preparing paths and trees\u2026","\u68EE\u65F6 Forestime \xB7 \u79BB\u7EBF\u5206\u4EAB\u7248":"Forestime \xB7 Offline edition","\u68EE\u65F6 Forestime":"Forestime","\u79BB\u7EBF\u8DE8\u5E73\u53F0\u5206\u4EAB\u7248 \xB7 \u6570\u636E\u672C\u5730\u4FDD\u5B58":"Offline edition \xB7 Stored locally",\u4E13\u6CE8\u8BA1\u65F6:"Timer","\u2726 \u6797\u95F4\u6F2B\u6B65 3D":"\u2726 Forest walk 3D",\u68EE\u6797\u4E0E\u6708\u5386:"Forest & calendar",\u4E09\u884C\u65E5\u5FD7:"Journal",\u8FC1\u79FB\u4E0E\u8BBE\u7F6E:"Data & settings","0 \u68F5\u6811":"0 trees","0/21 \u5730\u6807":"0/21 places",\u5012\u8BA1\u65F6:"Countdown",\u79D2\u8868:"Stopwatch","\u6BCF\u5B8C\u6210 2 \u8F6E\u6709\u6548\u4E13\u6CE8\uFF08\u226515\u5206\uFF09\u81EA\u52A8\u8FDB\u5165\u957F\u4F11\u606F":"Take a long break after two sessions of at least 15 minutes","\u77ED/\u957F\u4F11\u5468\u671F":"Break cycle",\u51C6\u5907\u4E13\u6CE8:"Ready","\u6BCF\u6EE1 25 \u5206\u949F\u79CD\u4E0B\u4E00\u68F5\u6811":"Grow a tree every 25 minutes","5 \u5206":"5 min","15 \u5206":"15 min","25 \u5206":"25 min","45 \u5206":"45 min",\u5206:"min",\u5F00\u59CB\u4E13\u6CE8:"Start focus",\u63D0\u524D\u6536\u5DE5:"Finish early",\u7ACB\u5373\u4F11\u606F:"Take a break",\u91CD\u7F6E:"Reset","\u300C\u6309\u7167\u81EA\u5DF1\u7684\u8282\u594F\u6765\u3002\u300D":"Work at your own pace.","\u4E13\u6CE8\u5B8C\u6210\uFF0C\u4F11\u606F\u4E00\u4F1A\u513F\u5427":"Session complete. Take a break.","\u2726 \u68EE\u6797\u5C0F\u7B7E":"\u2726 Forest thought",\u6362\u4E00\u7B7E:"Another",\u5F00\u59CB\u4F11\u606F:"Start break","\u53BB 3D \u6797\u95F4\u4F11\u606F":"Rest in 3D","5 \u5206\u949F\u540E\u518D\u4F11":"Break in 5 minutes",\u6682\u4E0D\u4F11\u606F:"Skip break",\u672C\u6B21\u5DE5\u4F5C\u7C7B\u578B\u4E0E\u6811\u79CD:"Category and tree","\u4E0B\u4E00\u68F5\u6811\u8FDB\u5EA6 0%":"Next tree 0%",\u5F53\u524D\u4EFB\u52A1\u4E0E\u8BA1\u5212:"Task and plan","\u7ED9\u8FD9\u8F6E\u4E13\u6CE8\u8D77\u4E2A\u540D\u5B57\uFF08\u53EF\u9009\uFF09":"Name this session (optional)","\u6DFB\u52A0\u5F85\u529E\u5C0F\u9879\uFF0C\u56DE\u8F66\u52A0\u5165\u2026":"Add a step and press Enter\u2026",\u52A0\u5165:"Add","\u6797\u95F4\u6F2B\u6B65 \xB7 \u6811\u6728\u6210\u957F\u3001\u65F6\u5149\u56DE\u6EAF\u4E0E\u5341\u5927\u533A\u57DF\u5F00\u653E\u4E16\u754C":"Explore the forest, growth and time travel","\u652F\u6301\u6309\u65E5\u6811\u6728\u6210\u957F\u9636\u6BB5\u4E0E\u65F6\u5149\u56DE\u6EAF\uFF1B\u5BFC\u5165\u542B\u7CBE\u786E\u7247\u6BB5\u7684 Windows v1.29 \u5907\u4EFD\u65F6\u53EF\u6309\u9879\u76EE\u9AD8\u4EAE\u6797\u5730\uFF0C\u5176\u4F59\u60C5\u51B5\u660E\u786E\u964D\u7EA7\u4E3A\u6309\u65E5\u56DE\u770B\uFF0C\u7EDD\u4E0D\u524D\u7AEF\u865A\u6784\u9879\u76EE\u5F52\u5C5E\u3002":"Imported Windows records with detailed time segments support project views. Otherwise, history is shown by date.",\u8D70\u8FDB\u4E09\u7EF4\u6797\u5730:"Step into the forest",\u68EE\u65F6\u4E09\u7EF4\u6797\u95F4\u6F2B\u6B65:"3D forest","\u2039 \u4E0A\u6708":"\u2039 Previous","2026 \u5E74 12 \u6708":"December 2026","\u4E0B\u6708 \u203A":"Next \u203A",\u4ECA\u5929:"Today","\u5BFC\u51FA CSV":"Export CSV",\u4E00:"Mon",\u4E8C:"Tue",\u4E09:"Wed",\u56DB:"Thu",\u4E94:"Fri",\u516D:"Sat",\u65E5:"Sun",\u5F53\u65E5\u8BB0\u5F55:"Day details","3D \u5C71\u8C37\u63A2\u7D22\u6863\u6848":"Valley discoveries","\u5BFC\u51FA Markdown":"Export Markdown",\u6628\u5929\u5B8C\u6210\u7684\u6700\u91CD\u8981\u6216\u611F\u6069\u7684\u4E8B:"What mattered yesterday, or made you grateful?","\u5199\u4E0B\u4E00\u4EF6\u503C\u5F97\u611F\u8C22\u6216\u6709\u6536\u83B7\u7684\u5C0F\u4E8B\u2026":"One thing you appreciated or achieved\u2026",\u6628\u5929\u53D1\u73B0\u53EF\u4EE5\u6539\u8FDB\u7684\u5730\u65B9:"What could you improve?","\u4E00\u4E2A\u53EF\u4EE5\u6E29\u548C\u8C03\u6574\u7684\u5C0F\u52A8\u4F5C\u2026":"One small adjustment\u2026",\u4ECA\u5929\u6700\u91CD\u8981\u7684\u4E8B:"What matters most today?","\u4ECA\u5929\u6700\u60F3\u63A8\u8FDB\u7684\u4E00\u4EF6\u8981\u4E8B\u2026":"One thing you want to move forward\u2026",\u4FDD\u5B58\u4ECA\u65E5\u4E09\u884C\u65E5\u5FD7:"Save today\u2019s journal",\u5386\u53F2\u65E5\u5FD7:"Past entries","\u968F\u624B\u8BB0\uFF08\u7075\u611F\u5907\u5FD8\uFF09":"Quick notes","\u4E13\u6CE8\u9014\u4E2D\u5192\u51FA\u7684\u5FF5\u5934\uFF0C\u8BB0\u4E0B\u4EE5\u514D\u5206\u5FC3\u2026":"Save a thought for later\u2026",\u8BB0\u4E0B:"Save","\u8DE8\u5E73\u53F0\u6570\u636E\u5BFC\u5165\u4E0E\u5BFC\u51FA\uFF08Windows \u21C4 macOS \u4E92\u901A\uFF09":"Move your data between Windows and macOS","\u672C\u5206\u4EAB\u7248\u76F4\u63A5\u8BFB\u5199\u4E0E Windows \u7248\u5B8C\u5168\u4E00\u81F4\u7684":"This edition uses the same files as Windows,",\u4E0E:"and","\u3002\u4F60\u53EF\u4EE5\u968F\u65F6\u5BFC\u5165 Windows \u5BFC\u51FA\u7684":". You can import a Windows","\u8FC1\u79FB\u5305\uFF0C\u4E5F\u53EF\u4EE5\u5BFC\u51FA":"backup, or export one from","\u8FC1\u56DE Windows\u3002":"to restore on Windows.","\u5BFC\u51FA\u5B8C\u6574\u8FC1\u79FB\u5305 (.zip)":"Export backup (.zip)","\u9009\u62E9\u8FC1\u79FB\u5305 (.zip) \u6216 state.json \u5BFC\u5165\u2026":"Import a backup (.zip) or state.json\u2026","\u4EC5\u672C\u6B21\u8FC1\u79FB\u5305\u542B\u9879\u76EE\u8D44\u6599\u548C\u5F15\u7528\u9879\u76EE\u7684\u62A5\u544A\uFF08\u672C\u673A\u4FDD\u5B58\u7684\u6570\u636E\u4E0D\u53D7\u5F71\u54CD\uFF09":"Include project data and related reports in this export only","\u4EC5\u672C\u6B21\u8FC1\u79FB\u5305\u542B\u6728\u5C4B\u4E66\u623F\u5E03\u7F6E\u3001\u8FDB\u5EA6\u8282\u70B9\u3001\u4F19\u4F34/\u81EA\u7136\u7B14\u8BB0\u3001\u4E66\u9662\u9605\u8BFB\u4E0E\u8F7B\u5EA6\u6D3B\u52A8\u504F\u597D\uFF08home-state.json\uFF0C\u9ED8\u8BA4\u4E0D\u542B\uFF09":"Include cabin d\xE9cor, milestones, companions, nature notes, reading and activity settings in this export only",\u5DF2\u89E3\u6790\u5907\u4EFD\u5185\u5BB9:"Backup preview",\u5BFC\u5165\u524D\u4F1A\u81EA\u52A8\u5C06\u672C\u673A\u73B0\u6709\u6570\u636E\u5907\u4EFD\u5230:"Current data will be backed up to",\u53D6\u6D88:"Cancel",\u786E\u8BA4\u5BFC\u5165\u5E76\u5E94\u7528:"Import and apply",\u5916\u89C2\u4E3B\u9898\u4E0E\u4F11\u606F\u89C4\u5219:"Appearance and breaks",\u754C\u9762\u914D\u8272:"Theme",\u6668\u96FE\u7EFF:"Morning mist",\u6696\u7C73\u767D:"Warm ivory",\u591C\u95F4\u68EE\u6797:"Forest night",\u6674\u5C71\u96FE\u84DD:"Mountain blue","3D \u68EE\u6797\u5B63\u8282 / \u5149\u7167 / \u753B\u8D28":"Season, lighting and quality","3D \u68EE\u6797\u5B63\u8282":"3D season",\u8DDF\u968F\u5B63\u8282:"Automatic",\u6625\u65E5:"Spring",\u76DB\u590F:"Summer",\u91D1\u79CB:"Autumn",\u51AC\u96EA:"Winter","3D \u68EE\u6797\u5149\u7167":"Lighting",\u8DDF\u968F\u65F6\u95F4:"Local time",\u6E05\u6668:"Dawn",\u767D\u5929:"Day",\u9EC4\u660F:"Dusk",\u591C\u665A:"Night","3D \u6797\u5730\u753B\u8D28":"Quality",\u6781\u81F4\u7701\u7535:"Power saver","\u5747\u8861\uFF08\u81EA\u52A8\uFF09":"Balanced (auto)",\u7CBE\u7F8E:"High",\u7535\u5F71:"Cinema","\u77ED\u4F11\u606F / \u957F\u4F11\u606F\u4E0E\u5EF6\u65F6\u4E0A\u9650":"Break length and snoozes","\u77ED\u4F11(\u5206)":"Short break (min)",\u6BCF\u51E0\u8F6E\u957F\u4F11:"Sessions per long break","\u957F\u4F11(\u5206)":"Long break (min)","\u8BA1\u5165\u5468\u671F\u95E8\u69DB(\u5206)":"Minimum focus (min)","\u6700\u591A\u5EF6\u65F6\u6B21\u6570(0\u4E0D\u9650)":"Snooze limit (0 = unlimited)","\u542F\u7528\u77ED\u4F11\u606F / \u957F\u4F11\u606F\u4EA4\u66FF\u5468\u671F":"Alternate short and long breaks","\u4E13\u6CE8/\u4F11\u606F\u7ED3\u675F\u65F6\u64AD\u653E\u67D4\u548C\u63D0\u793A\u97F3":"Play a gentle chime when the timer ends",\u4FDD\u5B58\u8BBE\u7F6E:"Save settings"};Object.assign(As,{\u754C\u9762\u8BED\u8A00:"Language",\u4FDD\u5B58:"Save",\u4ECA\u5929:"Today",\u7D2F\u8BA1:"All time",\u65E0:"None",\u4E0B\u4E00\u9879:"Next task",\u4FDD\u5B58\u6210\u529F:"Saved",\u8BBE\u7F6E\u5DF2\u4FDD\u5B58:"Settings saved",\u6682\u505C:"Pause",\u7EE7\u7EED:"Resume",\u4F11\u606F:"Break",\u5F00\u59CB:"Start",\u5DF2\u6682\u505C:"Paused",\u4E13\u6CE8\u4E2D:"Focusing",\u957F\u4F11\u606F\u5DF2\u6682\u505C:"Long break paused",\u957F\u4F11\u606F\u4E2D:"Long break",\u4F11\u606F\u5DF2\u6682\u505C:"Break paused",\u4F11\u606F\u4E2D:"On break",\u5EF6\u540E\u4F11\u606F\u4E2D:"Break postponed",\u7EE7\u7EED\u4F11\u606F:"Resume break",\u4E91\u6749:"Spruce",\u6A61\u6811:"Oak",\u6A31\u82B1:"Cherry",\u6A31\u82B1\u6811:"Cherry",\u94F6\u674F:"Ginkgo",\u81EA\u7531\u4E13\u6CE8:"General",\u4E8B\u52A1\u5DE5\u4F5C:"Admin",\u5B66\u4E60\u63D0\u5347:"Learning",\u5199\u4F5C\u5B9E\u9A8C:"Writing & research",\u6797\u5730\u5165\u53E3:"Trailhead",\u6728\u5C4B\u95E8\u524D:"Cabin porch",\u6797\u95F4\u6728\u5C4B:"Forest cabin",\u4E2A\u4EBA\u56FE\u4E66\u9986:"Library",\u6E56\u7554\u89C2\u666F\u53F0:"Lake lookout",\u6EAA\u6D41\u6728\u6865:"Creek bridge",\u4E34\u6C34\u4E66\u9662:"Waterside Academy",\u7AF9\u5F84\u6C34\u69AD:"Pavilion",\u7AF9\u5F84\u77F3\u9636:"Bamboo steps",\u4E1C\u5761\u542C\u98CE\u8336\u4EAD:"East Teahouse",\u897F\u5761\u89C2\u661F\u53F0:"West Observatory",\u6EAA\u7554\u98DE\u7011\u6C34\u8F66:"Waterwheel",\u677E\u6797\u79D8\u5BC6\u8425\u5730:"Pine Camp",\u5E7D\u7BC1\u7AF9\u5F84:"Bamboo Trail",\u4E91\u7AEF\u6D6E\u5C9B:"Floating Isle",\u98CE\u8F66\u82B1\u6D77\u539F\u91CE:"Windmill Meadow",\u7EEF\u6A31\u6C34\u955C\u82B1\u5ECA:"Cherry Walk",\u661F\u8424\u6C34\u6676\u79D8\u7A9F:"Crystal Grotto","\u5929\u95E8\u7EDD\u58C1 \xB7 \u542C\u4E91\u53E4\u949F":"Cliff Bell",\u5343\u5E74\u4E16\u754C\u6811\u5723\u6BBF:"World Tree",\u661F\u7A79\u4E91\u6BBF\u4E0E\u8679\u6865:"Sky Bridge","\u96EA\u5C71\u6E29\u6CC9 \xB7 \u542C\u96EA\u6C64\u6C60":"Hot Springs","\u6D77\u6EE8\u5C0F\u9547 \xB7 \u6F6E\u58F0\u706F\u5854":"Lighthouse","\u8424\u706B\u6E7F\u5730 \xB7 \u8377\u5858\u6728\u6808":"Lotus Walk","\u53E4\u8001\u9057\u8FF9 \xB7 \u85E4\u8513\u671B\u5854":"Vine Tower",\u6A31\u82B1\u62F1\u6865\u4E0E\u6CDB\u821F\u7801\u5934:"Cherry Pier",\u6DF1\u7AF9\u5C71\u6CC9\u53E4\u4EAD:"Spring Pavilion",\u94F6\u674F\u9EA6\u7530\u4E0E\u98CE\u7B5D\u5761:"Kite Hill",\u5E7D\u9083\u6676\u6E56\u6EB6\u6D1E\u5927\u5385:"Crystal Cavern",\u4E91\u6D77\u6D6E\u5C9B\u94FE\u4E0E\u5929\u7011:"Sky Falls",\u6797\u95F4\u8336\u4EAD:"Tea house",\u6797\u95F4\u5C0F\u61A9:"Forest break",\u9547\u6D77\u706F\u5854:"Lighthouse",\u6E56\u7554:"Lakeside",\u4FEF\u77B0\u6797\u5730:"Overview","\u6CBF\u6797\u5F84\u5DE1\u822A\u4E2D\u3000\xB7\u3000WASD \u81EA\u7531\u98DE\u884C\u3000\xB7\u3000F \u964D\u843D":"Cruising \xB7 WASD to fly freely \xB7 F to land","WASD \u98DE\u884C\u3000\xB7\u3000\u7A7A\u683C\u5347\u9AD8 / C \u964D\u4F4E\u3000\xB7\u3000[ / ] \u6362\u6A21\u5F0F\u3000\xB7\u3000F \u964D\u843D":"WASD to fly \xB7 Space / C for height \xB7 [ / ] change mode \xB7 F to land","\u62D6\u52A8\u770B\u56DB\u5468\u3000\xB7\u3000\u6309 W \u8D77\u8EAB\u884C\u8D70":"Drag to look around \xB7 W to stand","\u6CBF\u6797\u5F84\u6162\u6162\u8D70\u3000\xB7\u3000\u62D6\u52A8\u770B\u56DB\u5468\u6216\u6309 W \u81EA\u7531\u884C\u8D70":"Following the path \xB7 Drag to look \xB7 W to walk freely","WASD \u79FB\u52A8\u3000\xB7\u3000M \u6253\u5F00\u5C71\u8C37\u7ED8\u5377\u4E0E\u98CE\u94C3\u4F20\u9001\u3000\xB7\u30001~6 \u4F7F\u7528\u968F\u8EAB\u884C\u56CA\u9053\u5177":"WASD to move \xB7 M for map \xB7 1\u20136 for your pack",\u65F6\u5149\u56DE\u770B:"Time travel",\u5C71\u8C37\u5DE1\u793C:"Valley tour",\u6A31\u6E7E\u6CDB\u821F:"Boating",\u6A31\u6E7E\u89C2\u9C7C\u53F0:"Fish watching",\u6797\u95F4\u9A91\u884C:"Cycling",\u98DE\u8D8A\u6797\u6D77:"Above the trees","WASD \u8F7B\u5212 \xB7 \u62D6\u52A8\u73AF\u89C6":"WASD to row \xB7 Drag to look","\u62D6\u52A8\u73AF\u89C6 \xB7 \u968F\u65F6\u6536\u7AFF":"Drag to look \xB7 Reel in at any time","WASD \u9A91\u884C \xB7 \u7A7A\u683C\u5239\u8F66":"WASD to ride \xB7 Space to brake",\u70B9\u684C\u4E0A\u624B\u8BB0\u770B\u65E5\u5386:"Select the notebook to see the calendar",\u70B9\u4E66\u67B6\u6216\u684C\u9762\u7FFB\u9605:"Select the desk or a shelf","\u6309 W \u6216\u70B9\u300C\u8D77\u8EAB\u300D":"Press W or select Stand",\u6253\u5F00\u6797\u95F4\u624B\u8BB0:"Open journal",\u9605\u8BFB\u85CF\u4E66:"Books",\u7FFB\u5F00\u624B\u8BB0:"Journal",\u964D\u843D\u4E2D:"Landing",\u8D77\u98DE\u4E2D:"Taking off",\u8679\u6865\u6ED1\u7FD4:"Gliding",\u7ED3\u675F\u5BFB\u5149:"End quest","Q\u3000\u8F7B\u6643\u6811\u679D":"Q  Shake branch","Q\u3000\u6253\u4E2A\u6C34\u6F02":"Q  Skip a stone",\u8D77\u8EAB:"Stand",\u5B9A\u70B9\u63D0\u9192:"Alarm",\u8FD4\u56DE:"Back",\u8FD4\u56DE\u5730\u56FE:"Map",\u7EE7\u7EED\u6F2B\u6B65:"Continue",\u67E5\u770B:"View",\u79FB\u9664:"Remove",\u5173\u95ED:"Close",\u8BE6\u60C5:"Details",\u6536\u8D77\u8BE6\u60C5:"Hide details",\u98CE\u94C3\u4F20\u9001:"Travel",\u524D\u5F80\u6797\u5730\u5165\u53E3:"Trailhead",\u98CE\u94C3\u4F20\u9001\u81F3\u4E91\u7AEF:"Sky travel",\u524D\u5F80\u5F53\u65E5\u6811\u6797:"Visit trees",\u524D\u5F80\u6D3B\u52A8\u5CB8\u70B9:"Shore",\u98DE\u62B5\u4E0A\u7A7A:"Fly over",\u6E05\u98CE\u5F15\u8DEF:"Guide me",\u53D6\u6D88\u5F15\u8DEF:"Stop guide",\u6536\u56DE\u4FE1\u6807:"Remove pin","\u5904\u7406\u4E2D\u2026":"Working\u2026",\u6536\u56DE:"Remove",\u524D\u5F80:"Go",\u5B89\u653E:"Set",\u5165\u53E3:"Entrance","\u2713 \u5DF2\u8E0F\u8BBF":"\u2713 Visited","\u25C7 \u5F85\u63A2\u7D22":"\u25C7 Undiscovered",\u5F53\u524D\u7B5B\u9009\u4E0B\u6682\u65E0\u5730\u70B9:"No matches",\u6797\u95F4\u5C0F\u8DEF:"Trail",\u56DE\u5230\u5165\u53E3:"Return to the trailhead",\u6211\u7684\u6797\u5730:"My forest",\u6700\u65B0\u7684\u6811\u79BB\u5165\u53E3\u6700\u8FD1:"Your newest trees are closest to the entrance.",\u4ECA\u65E5\u6811\u724C:"Today\u2019s trees",\u8C03\u6574\u6811\u724C\u6807\u7B7E:"Edit tree tags","\u6309\u6700\u8FD1\u79CD\u4E0B\u7684\u987A\u5E8F\u67E5\u770B\uFF0C\u8C03\u6574\u4EFB\u52A1\u540D\u3001\u7C7B\u578B\u548C\u9879\u76EE":"Review recent trees, tasks, categories and projects","\u4ECA\u5929\u8FD8\u6CA1\u6709\u65B0\u6811\u3002\u6BCF\u7D2F\u8BA1\u4E13\u6CE8 25 \u5206\u949F\uFF0C\u5C31\u4F1A\u957F\u51FA\u4E00\u68F5\u3002":"No trees yet today. Every 25 minutes of focus grows one.","\u70B9\u5F00\u6811\u724C\uFF0C\u53EF\u5728\u672C\u673A\u6838\u5BF9\u5173\u8054\u5DE5\u4F5C\uFF0C\u518D\u8C03\u6574\u4EFB\u52A1\u540D\u3001\u5DE5\u4F5C\u7C7B\u578B\u4E0E\u9879\u76EE\u3002":"Select a tree to check its sessions and edit its tags.",\u53BB\u4ECA\u5929:"Today",\u8D70\u5230\u8FD9\u4E00\u5929\u7684\u6797\u5730:"Visit this day","\u8F7B\u89E6\u6811\u724C\uFF0C\u56DE\u987E\u8FD9\u4E00\u523B":"Select a tree to review the moment",\u67E5\u770B\u540C\u65E5\u5176\u4ED6\u6811:"Other trees from this day",\u6F2B\u6E38\u4ECA\u65E5\u6797\u5F84:"Today",\u6F2B\u6E38\u672C\u5468\u6797\u5F84:"This week",\u6F2B\u6E38\u8FD1\u4E03\u65E5\u6797\u5F84:"Last 7 days",\u6F2B\u6E38\u6240\u9009\u6797\u5F84:"Selected dates",\u6309\u5E74\u6708\u627E\u4E00\u7247\u6797\u5730:"Browse by month",\u79CD\u6811\u65F6\u7684\u4EFB\u52A1:"Task at completion",\u7EAA\u5FF5\u5EAD\u9662:"Memory garden",\u8FD4\u56DE\u6211\u7684\u6797\u5730:"My forest",\u9884\u89C8\u6210\u719F\u6797\u5730:"Preview a mature forest",\u540C\u666F\u56DB\u5B63:"Four seasons",\u6674\u6717:"Clear",\u8584\u96FE:"Mist",\u8F7B\u96E8:"Light rain",\u98D8\u96EA:"Snow",\u96E8\u540E:"After rain",\u5929\u6C14:"Weather",\u5B63\u8282:"Season",\u5149\u7167:"Light",\u753B\u8D28:"Graphics",\u8DDF\u968F\u7CFB\u7EDF:"System",\u81EA\u52A8:"Auto",\u504F\u597D\u8BBE\u7F6E:"Preferences",\u4E66\u9662\u7EED\u8BFB:"Study cards",\u9879\u76EE\u68EE\u6797:"Project grove",\u8D70\u56DE\u5165\u53E3:"Return to start",\u88C5\u626E\u65C5\u4EBA:"Customize",\u53D1\u578B:"Hair",\u670D\u88C5:"Outfit",\u80A4\u8272:"Skin tone",\u4F53\u578B:"Build",\u8EAB\u9AD8:"Height",\u822A\u62CD:"Aerial",\u661F\u6F6E\u706F\u5C7F:"Tidal Isle",\u4E91\u4E0A\u674F\u5EAD:"Apricot Court",\u7A7F\u8D8A\u5F02\u5883:"Other worlds","\u68EE\u65F6\u3000/\u3000\u5C71\u8C37\u7ED8\u5377":"Forestime / Valley map",\u8FD4\u56DE\u5C71\u8C37:"Return to valley","\u9009\u62E9\u4E00\u7247\u60F3\u53BB\u7684\u5929\u5730\u3002\u56DE\u6765\u65F6\uFF0C\u4F60\u4ECD\u5728\u51FA\u53D1\u7684\u5730\u65B9\u3002":"Choose a world. Return to the same spot at any time.","\u53BB\u770B\u770B \u2197":"Explore \u2197","\u5DF2\u5B89\u88C5 \u2197":"Installed \u2197","\u9884\u89C8 \u2197":"Preview \u2197",\u672C\u6B21\u4F7F\u7528:"Use for this visit",\u5B89\u88C5\u5F02\u5883:"Install",\u786E\u8BA4\u79FB\u9664:"Remove","\uFF0B \u5BFC\u5165\u5F02\u5883":"+ Import world","\u4EC5\u5B89\u88C5\u672C\u673A JSON \u6570\u636E\u5305\uFF0C\u6700\u591A 12 \u4EFD\u3002":"Local JSON maps only. Up to 12 can be installed.","\u652F\u6301\u672C\u5730 JSON\uFF0C\u6D4F\u89C8\u5668\u7248\u53EA\u4FDD\u7559\u5230\u672C\u6B21\u6F2B\u6B65\u7ED3\u675F\u3002":"Local JSON maps last for this walk only.","\u6CBF\u7740\u8424\u706F\u8D70\u5411\u767D\u5854\uFF0C\u98DE\u5230\u6F6E\u6C50\u548C\u661F\u5149\u4E4B\u95F4\u3002":"Follow the lights to the tower and fly above the tide.","\u8D8A\u8FC7\u6731\u95E8\uFF0C\u6CBF\u674F\u6797\u5BFB\u4E00\u5904\u770B\u65E5\u51FA\u7684\u9AD8\u53F0\u3002":"Follow the apricots past the red gate to a sunrise lookout.",\u56DE\u5C71\u8C37:"Return",\u6362\u4E00\u5904:"Worlds",\u98DE\u8D77\u6765:"Fly",\u843D\u5730:"Land",\u4E0B\u4E2A\u5730\u6807:"Next stop",\u56DE\u8D77\u70B9:"Start","WASD \u79FB\u52A8\u3000\u62D6\u52A8\u73AF\u89C6\u3000F \u8D77\u964D\u3000\u7A7A\u683C\u4E0A\u5347\u3000Shift \u4E0B\u964D":"WASD to move \xB7 Drag to look \xB7 F to fly \xB7 Space up \xB7 Shift down","\u6797\u5730\u5DF2\u6709\u53D8\u5316\uFF0C\u8BF7\u9000\u51FA\u540E\u91CD\u65B0\u6253\u5F00\u3002":"The forest has changed. Reopen it to refresh.","\u8FD8\u6CA1\u6709\u53EF\u7528\u7684\u6728\u7B7E\u3002\u5148\u53BB\u770B\u770B\u5EAD\u524D\u7684\u98CE\u666F\u5427\u3002":"No tokens yet. You can still explore the grounds.","\u8BF7\u5148\u5F00\u901A\u6797\u5F84\uFF0C\u5E76\u5728\u5DE5\u4F5C\u8BB0\u5F55\u4E2D\u542F\u7528\u8BA1\u5212\u680F\u3002":"Unlock the trail and enable plans in Work log first.","\u8BF7\u5199\u4E0B\u4E00\u4EF6\u4E8B\uFF0C\u9650 128 \u4E2A\u5B57\u3002":"Write one step, up to 128 characters.","\u4E0B\u4E00\u9879\u8BA1\u5212\u91CC\u5DF2\u6709\u8FD9\u4EF6\u4E8B\u3002":"This step is already in your plan.","\u4E0B\u4E00\u9879\u8BA1\u5212\u5DF2\u6EE1\uFF0C\u8BF7\u5148\u6574\u7406\u8BA1\u5212\u3002":"Your next plan is full. Shorten it first.","\u5DF2\u8FFD\u52A0\u5230\u4E0B\u4E00\u9879\u8BA1\u5212\uFF0C\u539F\u6765\u7684\u5185\u5BB9\u90FD\u4FDD\u7559\u4E86\u3002":"Added to your next plan. Existing items were kept.","\u5DE5\u4F5C\u8BB0\u5F55\u5DF2\u79FB\u9664\u6216\u9690\u85CF\u3002":"That record is unavailable.","\u65E0\u6CD5\u8BFB\u5199\u8FD9\u53F0\u7535\u8111\u7684\u95EE\u9053\u8BB0\u5F55\u3002\u539F\u5B58\u6863\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u68C0\u67E5\u76EE\u5F55\u548C Windows \u8D26\u6237\u3002":"Unable to open the local journal. Check the folder and Windows account.",\u663E\u793A\u5EA7\u53F3\u94ED:"Show motto",\u7EED\u8BFB\u4E66\u9662\u5361\u7247:"Continue reading",\u4ECA\u65E5\u5DE5\u4F5C:"Today",\u672C\u5468\u5DE5\u4F5C:"This week",\u7D2F\u8BA1\u5DE5\u4F5C:"All time",\u6682\u65E0\u8BB0\u5F55:"No entries",\u6682\u65E0\u65E5\u5FD7:"No entries",\u4F11\u606F\u7ED3\u675F:"Break over",\u5DE5\u4F5C\u7C7B\u578B:"Category",\u5168\u90E8\u9879\u76EE:"All projects",\u672A\u5F52\u7C7B:"Unassigned",\u5F00\u59CB\u8BA1\u65F6:"Start",\u5DE5\u4F5C\u65F6\u95F4:"Focus time",\u4F11\u606F\u65F6\u95F4:"Break time",\u5DE5\u4F5C\u65F6\u6BB5:"Focus hours",\u5DE5\u4F5C\u8BB0\u5F55:"Work log",\u5DF2\u4FDD\u5B58:"Saved"});var Kn=!1;var Cs=(n,e)=>Kn?e:n,bd=/[\u3400-\u9fff]/,Ir=n=>Object.hasOwn(As,n)?As[n]:n;function Sd(n){if(!Kn||typeof n!="string"||!bd.test(n))return n;let e=n.trim(),t=Ir(e);if(t===e){let i=e.split(/\s*·\s*/);i.length>1&&i.length<12?t=i.map(Sd).join(" \xB7 "):t=e.replace(/^(\d+) 年 (\d+) 月$/,(r,s,a)=>new Date(+s,+a-1,1).toLocaleDateString("en",{year:"numeric",month:"long"})).replace(/^(\d+) 月 (\d+) 日的林地$/,"Grove \xB7 $1/$2").replace(/^(\d+) 年$/,"$1").replace(/^([0-9,]+) 棵(?:树)?(?:　下一棵 (\d+%))?$/,(r,s,a)=>s+(s==="1"?" tree":" trees")+(a?" \xB7 Next "+a:"")).replace(/^(\d+\/\d+) 地标$/,"$1 landmarks").replace(/^长休周期 (.*)$/,"Long break $1").replace(/^下一休为 (\d+) 分长休$/,"Next break \xB7 $1 min").replace(/^下一棵树进度 (\d+%).*$/,"Next tree $1 \xB7 25 min per tree").replace(/^高度 (\d+) m$/,"Height $1 m").replace(/^距当前 (\d+) m$/,"$1 m away").replace(/^今天第 (\d+) 棵$/,"Tree $1 today").replace(/^风铃([甲乙丙])：空槽$/,(r,s)=>"Chime "+"ABC"["\u7532\u4E59\u4E19".indexOf(s)]+" \xB7 Empty").replace(/^(\d+)日$/,"Day $1").replace(/^(\d+)棵\)$/,"$1 trees)").replace(/^(\d+)-(\d+) \((\d+)日$/,"$1-$2 ($3").replace(/^(\d{4}-\d\d-\d\d) \((\d+)棵\)$/,"$1 ($2 trees)").replace(/^(\d+) 年 (\d+) 月 (\d+) 日$/,"$1-$2-$3").replace(/^(\d+) 月 (\d+) 日(　今天| 这一周|的林地)?$/,(r,s,a,l)=>s+"/"+a+(l==="\u3000\u4ECA\u5929"?" \xB7 Today":l===" \u8FD9\u4E00\u5468"?" \xB7 Week":l?" grove":"")).replace(/^(\d+) 月$/,(r,s)=>new Date(2026,+s-1,1).toLocaleDateString("en",{month:"long"})).replace(/^(\d+) 棵　(.+)$/,(r,s,a)=>s+" trees \xB7 "+Ir(a)).replace(/^探索 (\d+\/\d+)（秘境 (\d+\/\d+)$/,"Found $1 (hidden $2").replace(/^新区 (\d+\/\d+)）$/,"new $1)").replace(/^风铃 (\d+\/\d+)$/,"Chimes $1").replace(/^探索总进度 /,"Discovery ").replace(/^12 秘境 \((\d+)\) \+ 9 开放世界风物 \((\d+)\)$/,"Hidden $1/12 \xB7 Landmarks $2/9").replace(/^(\d+) 棵开放$/,"Opens at $1 trees").replace(/^再种 (\d+) 棵，就能见到(.+)。$/,(r,s,a)=>s+" more trees for "+Ir(a)).replace(/^(\d+) 天$/,"$1 days").replace(/^(累计)?专注 (\d+) 分钟$/,"$2 min focus").replace(/^专注 (\d+) 分钟　(.+)$/,(r,s,a)=>s+" min focus \xB7 "+Ir(a)).replace(/^(\d+) 个活跃日$/,"$1 active days").replace(/^项目林地能力：当前离线网页版.*$/,"Daily views and time travel are available. Use Windows for full project management.").replace(/^当前本机数据目录：/,"Local storage \xB7 ").replace(/^(.+)上空$/,(r,s)=>"Above "+Ir(s)).replace(/^E　(.+)$/,(r,s)=>"E  "+Ir(s))}return t===e?n:n.replace(e,()=>t)}var Md=new WeakMap,Td=["aria-label","title","placeholder","alt"],To=".sageLayer,script,style,textarea,[contenteditable],.ideaRow,.planItem,.diaryEntry,.mottoLine,#mottoLine,.ybText,.worldCardTitle b,.worldDesc[contenteditable],[data-preserve-text]";function Hc(n,e,t){let i=Md.get(n)||new Map,r=i.get(e);if(r&&r.display===t){if(Kn)return;t=r.source}if(Kn&&!bd.test(t))return;let s=Kn?Sd(t):t;if(!(Kn&&s===t)){if(Kn)i.set(e,{source:t,display:s}),Md.set(n,i);else if(r)i.delete(e);else return;e==="#"?n.nodeValue=s:n.setAttribute(e,s)}}function Es(n){if(n.nodeType===3){n.parentElement?.closest(To)||Hc(n,"#",n.nodeValue);return}if(!(n.nodeType!==1||n.matches(To))){for(let e of Td)n.hasAttribute(e)&&Hc(n,e,n.getAttribute(e));for(let e of n.childNodes)Es(e)}}var So;function Am(n){Kn!==n&&(So?.disconnect(),Kn=n,document.documentElement.lang=n?"en":"zh-CN",Es(document.body),Es(document.querySelector("title")),n&&(So||(So=new MutationObserver(e=>{for(let t of e)if(t.type==="attributes"){let i=t.target;!i.closest(To)&&i.hasAttribute(t.attributeName)&&Hc(i,t.attributeName,i.getAttribute(t.attributeName))}else if(t.type==="characterData")Es(t.target);else if(!t.target.closest?.(To))for(let i of t.addedNodes)Es(i)})),So.observe(document.body,{subtree:!0,childList:!0,characterData:!0,attributes:!0,attributeFilter:Td})))}typeof window<"u"&&document.getElementById("interfaceLanguage")&&window.addEventListener("forest-language",n=>Am(n.detail===!0));Object.assign(As,{\u6797\u95F4\u5149\u666F:"Forest scenery","\u8DDF\u968F\u7535\u8111\u7684\u672C\u5730\u65E5\u671F\u548C\u65F6\u95F4\u3002\u5B63\u8282\u4E0E\u5149\u7167\u6CBF\u7528\u5DE5\u4F5C\u68EE\u6797\u7684\u8BBE\u7F6E\u3002":"Uses local time. The main forest shares your season and light settings.",\u5929\u6C14\u6C1B\u56F4:"Weather",\u968F\u5B63:"Seasonal","\u672C\u5730\u5373\u65F6\u6C1B\u56F4\u8C03\u8282\uFF0C\u4E0D\u6539\u53D8\u539F\u5B63\u8282\u8BBE\u7F6E\uFF1B\u8F7B\u96E8\u653E\u6674\u6216\u9009\u300C\u96E8\u540E\u300D\u53EF\u89C1\u5F69\u8679\u4E0E\u6E7F\u6DA6\u6C34\u6D3C\uFF0C\u8D70\u8FDB\u6728\u5C4B\u81EA\u52A8\u907F\u96E8\u96EA\uFF0C\u51CF\u5C11\u52A8\u6001\u4E0B\u4FDD\u6301\u9759\u8C27\u5149\u8272\u3002":"Weather is local to this walk. A clearing shower brings a rainbow and pools of water. The cabin provides shelter.",\u52A8\u6001\u6548\u679C:"Motion",\u968F\u98CE\u800C\u52A8:"Natural",\u51CF\u5C11\u52A8\u6001:"Reduced","\u4E0E\u300C\u5916\u89C2\u300D\u540C\u6B65\u3002\u51CF\u5C11\u52A8\u6001\u4F1A\u8BA9\u679D\u53F6\u3001\u52A8\u7269\u548C\u5929\u7A7A\u9759\u4E0B\u6765\uFF0C\u4ECD\u53EF\u81EA\u7531\u79FB\u52A8\u3002":"Reduced motion keeps the woods, wildlife and sky still. You can still move freely.",\u5747\u8861:"Balanced","\u9ED8\u8BA4\u5E73\u8861\u6863\uFF1A\u5F00\u542F\u67D4\u548C\u9634\u5F71\u4E0E\u6838\u5FC3\u751F\u6001\u7EC6\u8282\uFF0C\u6D41\u7545\u5EA6\u4E0D\u8DB3\u65F6\u81EA\u52A8\u4E94\u9636\u62A4\u822A\u3002":"Soft shadows and wildlife detail. The renderer adapts to maintain smooth movement.",\u559C\u6B22\u7684\u4F11\u606F\u89C6\u89D2:"Favourite view",\u8BBE\u4E3A\u559C\u6B22\u7684\u89C6\u89D2:"Save this view","\u5728\u6797\u95F4\u6216\u4E91\u7AEF\u7AD9\u5B9A\u540E\u53EF\u8BBE\u4E3A\u559C\u6B22\u7684\u89C6\u89D2\uFF0C\u4E4B\u540E\u4E00\u952E\u76F4\u8FBE\u3002\u4EC5\u4FDD\u5B58\u5728\u672C\u673A\u3002":"Stand still on the ground or in the air to save this viewpoint on this device.",\u63A2\u7D22\u4E0E\u89C2\u5BDF:"Explore and observe",\u81EA\u7136\u89C2\u5BDF:"Nature encounters",\u5F00\u542F:"On","\u9ED8\u8BA4\u5173\u95ED\u3002\u5F00\u542F\u540E\uFF0C\u6B65\u884C\u9760\u8FD1\u6C34\u5CB8\u3001\u4E91\u7AEF\u3001\u6C34\u955C\u6708\u95E8\u6216\u6728\u5C4B\u7089\u706B\u65F6\uFF0C\u4F1A\u5076\u5C14\u89E6\u53D1\u8F7B\u67D4\u7684\u81EA\u7136\u89C2\u5BDF\u5C0F\u666F\u3002":"Occasional quiet encounters by the water, the moon gate, the clouds or the hearth. Off by default.","\u5F00\u542F\u65F6\u53EF\u5728\u4E91\u7AEF\u6D6E\u5C9B\u4E0E\u661F\u7A79\u4E91\u6BBF\u4E4B\u95F4\u6CBF\u661F\u5149\u8679\u6865\u6ED1\u7FD4\uFF1B\u5173\u95ED\u540E\u4E0D\u518D\u663E\u793A\u6ED1\u7FD4\u63D0\u793A\uFF0C\u81EA\u7531\u6B65\u884C\u6216\u98DE\u79BB\u3002":"Glide along the starlit bridge between the islands and the cloud palace.",\u6811\u6728\u6210\u957F\u4E0E\u9879\u76EE\u663E\u793A:"Growth and projects",\u6811\u6728\u65E5\u9F84\u6210\u957F:"Age trees by day",\u9636\u6BB5\u67D4\u548C\u8FC7\u6E21:"Smooth transitions",\u9879\u76EE\u5730\u9762\u6807\u8BB0:"Project markers","\u4E09\u9879\u5F00\u5173\u53EF\u72EC\u7ACB\u751F\u6548\uFF1B\u5173\u95ED\u6811\u6728\u65E5\u9F84\u6210\u957F\u5C06\u7ACB\u5373\u6062\u590D\u7ECF\u5178\u6210\u5E74\u6797\u5916\u89C2\uFF0C\u4E0D\u6539\u53D8\u5DE5\u65F6\u6216\u6811\u6570\u3002":"Turn growth off to see mature trees. The number of trees and focus time will stay the same.",\u754C\u9762\u4E0E\u660E\u4FE1\u7247:"Controls and postcards",\u7B80\u6D01\u754C\u9762:"Compact",\u5B8C\u6574\u754C\u9762:"Full","\u7B80\u6D01\u754C\u9762\u9ED8\u8BA4\u5C06\u9053\u5177\u680F\u6536\u7EB3\u8FDB\u300C\u884C\u56CA\u300D\u6309\u94AE\uFF0C\u6570\u5B57\u952E 1\u20136 \u59CB\u7EC8\u76F4\u8FBE\uFF1B\u6309 H \u53EF\u968F\u65F6\u8FDB\u5165\u51C0\u666F\u3002":"Compact mode tucks tools into your pack. Press 1\u20136 to use them or H to hide controls.",\u5355\u65E5:"One day",\u672C\u5468:"This week",\u51C0\u666F\u65E0\u5B57:"No text",\u65E5\u671F\u4E0E\u5149\u666F:"Date and scene",\u7D2F\u8BA1\u68F5\u6570:"Total trees",\u5F53\u524D\u683C\u8A00:"Motto","\u4EFB\u52A1\u6807\u9898\u3001\u8BA1\u5212\u4E0E\u65E5\u8BB0\u6B63\u6587\u7EDD\u4E0D\u4F1A\u52A0\u5165\u660E\u4FE1\u7247\uFF1B\u7EAF\u7559\u5F71 K \u59CB\u7EC8\u65E0\u6587\u5B57\u3002":"Postcards never include tasks, plans or journal entries. Press K for a photo without text.",\u6797\u95F4\u73AF\u5883\u97F3:"Soundscape",\u5F00\u542F\u58F0\u97F3:"Enable sound",\u603B\u97F3\u91CF:"Master volume",\u58F0\u97F3\u573A\u666F:"Sound preset",\u968F\u666F\u800C\u53D8:"Follow scene",\u6797\u95F4\u6E05\u6668:"Forest morning",\u6EAA\u6C34\u6F7A\u6F7A:"Brook",\u96E8\u843D\u7A97\u524D:"Rain at the window",\u56F4\u7089\u5C0F\u61A9:"Fireside",\u6797\u95F4\u8F7B\u7434:"Piano","\u98CE\u968F\u98DE\u884C\u4E0E\u6D77\u62D4\u53D8\u5316\uFF0C\u767D\u5929\u758F\u843D\u9E1F\u9E23\uFF0C\u591C\u95F4\u866B\u58F0\u8F7B\u8D77\uFF1B\u8D70\u8FD1\u98DE\u7011\u3001\u8425\u5730\u7BDD\u706B\u3001\u6728\u5C4B\u6216\u4E91\u7AEF\u6D6E\u5C9B\u65F6\uFF0C\u6C34\u58F0\u3001\u7089\u706B\u4E0E\u7A7A\u7075\u5FAE\u54CD\u81EA\u7136\u63A5\u66FF\u3002":"Wind shifts with flight and altitude. Birds sing by day and insects take over at night.",\u5206\u8F68\u8C03\u8282:"Track volumes","\u5404\u7EC4\u97F3\u91CF\u5355\u72EC\u8BB0\u5FC6\u3002\u6700\u5C0F\u5316\u65F6\u9759\u97F3\uFF0C\u4E0D\u6539\u53D8\u7CFB\u7EDF\u97F3\u91CF\u6216\u5230\u65F6\u94C3\u58F0\u3002\u5F55\u97F3\u6765\u6E90\u89C1\u300C\u6F2B\u6B65\u8BF4\u660E\u300D\u3002":"Each mix is saved separately. Minimizing the window mutes the scene.",\u5B8C\u6210:"Done",\u8BD5\u5C55\u7FC5\u7FFC:"Try wings",\u5916\u8C8C:"Appearance",\u670D\u9970\u914D\u9970:"Clothes",\u7FC5\u7FFC:"Wings",\u6817\u68D5\u77ED\u53D1:"Chestnut crop",\u58A8\u8272\u9AD8\u675F:"High ponytail",\u94F6\u767D\u4FA7\u5206:"Silver side part",\u7EA2\u8336\u77ED\u5377:"Auburn curls",\u6696\u767D:"Porcelain",\u6D45\u9EA6:"Wheat",\u871C\u68D5:"Honey",\u6DF1\u68D5:"Deep brown",\u8863\u7740:"Outfit",\u677E\u6797\u884C\u88C5:"Pine jacket",\u8D64\u67AB\u6597\u7BF7:"Maple cloak",\u6708\u6E56\u957F\u886B:"Moonlit robe",\u6668\u66E6\u8F7B\u88C5:"Dawn tunic","\u7EC6\u90E8\u98CE\u8C8C\uFF08\u672C\u673A\u4FDD\u5B58\uFF09":"Fine details \xB7 This device",\u8EAB\u9AD8\u6BD4\u4F8B:"Height",\u4F53\u578B\u8F6E\u5ED3:"Build",\u7EA4\u7EC6:"Slim",\u5300\u79F0:"Medium",\u5BBD\u539A:"Broad",\u8138\u578B\u795E\u6001:"Face",\u67D4\u548C:"Gentle",\u7ECF\u5178:"Classic",\u6E05\u4FCA:"Sculpted",\u8FDB\u9636\u53D1\u578B:"Hairstyles",\u7ECF\u5178\u53D1\u578B:"Original",\u5C42\u6B21\u6CE2\u6CE2:"Layered bob",\u98D8\u9038\u957F\u53D1:"Long hair",\u9AD8\u9A6C\u5C3E:"Ponytail",\u6587\u96C5\u53D1\u9AFB:"Bun",\u6E29\u67D4\u6CE2\u6D6A:"Soft waves",\u8FD8\u539F\u9ED8\u8BA4\u7EC6\u90E8\u98CE\u8C8C:"Reset details","\u5DF2\u81EA\u52A8\u4FDD\u5B58 \xB7 V \u5207\u6362\u89C6\u89D2\uFF0C\u8FDB\u5C4B\u540E\u6682\u7528\u7B2C\u4E00\u4EBA\u79F0":"Saves automatically. Press V to change perspective.","\u6253\u5F00\u300A\u68EE\u65F6\u5C71\u8C37\u7ED8\u5377 \xB7 \u5F00\u653E\u4E16\u754C\u300B\u5927\u5730\u56FE\u4E0E\u4F20\u9001":"Open the valley map",\u5F00\u653E\u4E16\u754C\u98CE\u7269:"Landmarks",\u79D8\u5883\u5DE1\u793C:"Hidden places",\u6797\u95F4\u5BFB\u5149:"Forest lights","5 \u679A\u91D1\u53F6":"Five golden leaves",\u56DB\u5B63\u62FE\u9057\u518C:"Seasonal finds",\u9009\u62E9\u5DF2\u89E3\u9501\u7684\u5730\u70B9\u524D\u5F80:"Choose an open location to travel",\u81EA\u52A8\u8FD0\u955C\u4E0E\u98DE\u884C:"Tours and flight","\u514D\u64CD\u4F5C\u9759\u9759\u6B23\u8D4F\u5C71\u8C37\u3001\u6797\u5F84\u4E0E\u5341\u5927\u5F00\u653E\u4E16\u754C\u5C71\u6D77\u98CE\u5149\uFF1B\u6309\u4EFB\u610F\u952E\u3001\u62D6\u52A8\u9F20\u6807\u3001Esc \u6216\u4F11\u606F\u7ED3\u675F\u5747\u53EF\u968F\u65F6\u505C\u6B62\u3002\u51CF\u5C11\u52A8\u6001\u4E0B\u5207\u6362\u4E3A\u67D4\u548C\u5B9A\u683C\u666F\u522B\u3002":"Select a camera route. Move or press Esc to stop.",\u7A7F\u8D8A\u6668\u96FE:"Morning mist","\u6CBF\u6668\u96FE\u6797\u5F84\u8F7B\u63A0\u8336\u4EAD\u3001\u6728\u5C4B\u4E0E\u6C34\u955C\u82B1\u5ECA\uFF08\u7EA6 26 \u79D2\uFF09":"Drift past the tea house, cabin and cherry walk.",\u73AF\u7ED5\u4E16\u754C\u6811:"Circle the World Tree","360\xB0 \u7F13\u7ED5\u5343\u5E74\u4E16\u754C\u6811\u5723\u6BBF\u4E0E\u6D41\u91D1\u51A0\u5C42\uFF08\u7EA6 28 \u79D2\uFF09":"Orbit the ancient tree and its luminous roots.",\u6CBF\u6CB3\u98DE\u884C:"Follow the river","\u81EA\u98DE\u7011\u6DF1\u6F6D\u987A\u6EAA\u63A0\u6865\uFF0C\u4E00\u8DEF\u6ED1\u5411\u955C\u6E56\u6CE2\u5149\uFF08\u7EA6 26 \u79D2\uFF09":"Sweep downstream over the bridge and towards the lake.",\u8FFD\u9010\u843D\u65E5:"Chase the sunset","\u63A0\u8FC7\u98CE\u8F66\u82B1\u6D77\u4E0E\u5929\u95E8\u7EDD\u58C1\uFF0C\u8FCE\u5411\u7FA4\u5C71\u66AE\u8272\uFF08\u7EA6 28 \u79D2\uFF09":"Follow the windmills and cliffs towards the setting sun.",\u4E91\u6D77\u4E4B\u65C5:"Sea of clouds","\u767B\u4E34\u4E91\u7AEF\u6D6E\u5C9B\u4E0E\u661F\u7A79\u4E91\u6BBF\uFF0C\u7A7F\u884C\u4E91\u6D77\u8679\u6865\uFF08\u7EA6 30 \u79D2\uFF09":"Cross the floating islands and rainbow bridge.",\u56DE\u987E\u672C\u5468\u5DE5\u4F5C\u6797\u5730:"This week\u2019s forest","\u4F9D\u672C\u5468\u771F\u5B9E\u79CD\u4E0B\u7684\u5DE5\u4F5C\u6811\u6728\u751F\u6210\u67D4\u548C\u56DE\u770B\uFF08\u7EA6 24 \u79D2\uFF09":"Revisit the trees planted during this week\u2019s sessions.",\u5C71\u6D77\u5168\u666F\u5DE1\u6E38:"Mountains and sea","\u4ECE\u6668\u66E6\u5C71\u8C37\u8D77\u98DE\uFF0C\u63A0\u6A31\u82B1\u6E56\u3001\u4E91\u6D77\u6D6E\u5C9B\u3001\u53E4\u8001\u9057\u8FF9\u3001\u96EA\u5C71\u6E29\u6CC9\u3001\u6DF1\u7AF9\u91D1\u79CB\u3001\u6D77\u6EE8\u706F\u5854\u4E0E\u8424\u706B\u6E7F\u5730\uFF0C\u6CBF\u6EAA\u5F52\u6728\u5C4B\uFF08\u7EA6 42 \u79D2\uFF09":"Tour the valley, cherry lake, islands and coast.","5 \u79CD\u98DE\u884C\u6A21\u5F0F":"Five ways to fly",\u81EA\u7531\u98DE\u884C:"Free flight",\u6ED1\u7FD4\u98DE\u884C:"Gliding",\u5FA1\u98CE\u98DE\u884C:"Ride the wind",\u5FA1\u5251\u98DE\u884C:"Sword flight",\u81EA\u52A8\u5DE1\u6E38:"Cruise","\u8D77\u98DE\u540E\u4E5F\u53EF\u5728\u5E95\u90E8\u98DE\u884C\u6A21\u5F0F\u6761\u70B9\u9009\u6216\u6309 [ / ]\uFF08\u98DE\u884C\u4E2D\u4EA6\u53EF\u6309 X\uFF09\u5207\u6362\u300C\u81EA\u7531 / \u6ED1\u7FD4 / \u5FA1\u98CE / \u5FA1\u5251 / \u5DE1\u6E38\u300D\uFF0C\u6309 P \u5FEB\u6377\u5F00\u5173\u5DE1\u6E38\u3002\u5FA1\u5251\u6A21\u5F0F\u811A\u8E0F\u9752\u7389\u6D41\u91D1\u98DE\u5251\uFF0C\u5FA1\u98CE\u6A21\u5F0F\u53EF\u4E58\u5C71\u8C37\u4E0A\u5347\u6696\u6C14\u6D41\u67F1\u6276\u6447\u76F4\u4E0A\u3002":"Select a mode in the air with the flight bar or [ and ].","7 \u79CD\u6797\u95F4\u4E92\u52A8\u52A8\u4F5C":"Seven gestures",\u8E72\u5BDF\u82B1\u8349:"Inspect flowers",\u8349\u5730\u9759\u5750:"Sit in the grass",\u9760\u6811\u9605\u8BFB:"Read by a tree",\u54C1\u8336\u8212\u5C55:"Drink tea",\u8F7B\u629A\u751F\u7075:"Pet an animal",\u62FE\u53F6\u8D4F\u74E3:"Collect a leaf",\u4E34\u98CE\u773A\u671B:"Look out","\u5728\u5E95\u90E8\u6A21\u5F0F\u680F\u70B9\u51FB\u300C\u52A8\u4F5C\u300D\u6216\u6309 X \u5373\u53EF\u5FEB\u6377\u5C55\u5F00 7 \u79CD\u6797\u95F4\u4E92\u52A8\u52A8\u4F5C\uFF08\u7B80\u6D01\u4E0E\u5B8C\u6574\u754C\u9762\u5747\u53EF\u4E00\u952E\u89E6\u8FBE\uFF09\uFF0C\u4EFB\u610F\u79FB\u52A8\u952E\u6216 Esc \u5373\u523B\u6253\u65AD\uFF0C\u4E0D\u6539\u53D8\u5DE5\u65F6\u4E0E\u6811\u6570\u3002":"Press X on the ground to see all gestures. Move or press Esc to stop.","\u4F11\u606F\u65F6\uFF0C\u53BB\u54EA\u91CC\u5750\u5750\uFF1F":"Where to rest","\u70B9\u300C\u7A97\u8FB9\u9759\u8D4F\u300D\u6536\u8D77\u5DE5\u5177\uFF0C\u4FDD\u7559\u4F11\u606F\u65F6\u949F\u3002\u70B9\u300C\u7EE7\u7EED\u63A2\u7D22\u300D\u6216\u6309 Esc \u5C31\u80FD\u56DE\u6765\u3002\u7ED8\u5377\u4E0A\u7684\u6570\u5B57\u53EF\u4EE5\u5C55\u5F00\uFF0C\u9010\u4E2A\u9009\u62E9\u9644\u8FD1\u5730\u70B9\u3002":"Window seat keeps the clock visible. Press Esc to return. On the map, open a numbered cluster to see nearby places.","\u6811\u724C\u4E0A\u53EF\u8BB0\u4F4F\u4E00\u68F5\u6811\uFF0C\u4E5F\u80FD\u6253\u5F00\u540C\u65E5\u7EAA\u5FF5\u5EAD\u9662\u3002\u56DE\u770B\u65F6\u9009\u62E9\u9879\u76EE\u4E0E\u65F6\u95F4\u8303\u56F4\uFF0C\u8DEF\u9762\u7684\u53CC\u53F6\u4EE3\u8868\u5171\u540C\u57F9\u80B2\u3002\u7528\u300C\u5BF9\u7167\u4E0A\u5468\u300D\u67E5\u770B\u4E03\u5929\u524D\u7684\u6811\u9F84\uFF0C\u4E66\u7B7E\u4FDD\u5B58\u5728\u672C\u673A\u3002":"Bookmark a tree or open the garden for its day. History filters by date or project.","\u70B9\u300C\u6728\u5C4B\u300D\u6216\u6309 B \u8FDB\u5C4B\uFF0C\u53EF\u4EE5\u5728\u7A97\u8FB9\u770B\u666F\u3001\u5E03\u7F6E\u4E66\u623F\uFF0C\u6216\u7FFB\u5F00\u684C\u9762\u624B\u8D26\u3002\u70B9\u300C\u4E66\u9662\u300D\u5230\u7AF9\u6797\uFF0C\u6253\u5F00\u4E66\u684C\u5C31\u80FD\u906E\u4F4F\u4E0B\u53E5\u8BD5\u80CC\u3002\u7A84\u7A97\u4F1A\u628A\u8FD9\u4E24\u4E2A\u5165\u53E3\u6536\u8FDB\u300C\u66F4\u591A\u300D\u3002":"Select Cabin or press B to enter. Read by the fire or use the desk.","\u5728\u300C\u4F19\u4F34\u300D\u91CC\u547C\u5524\u5C0F\u732B\u6216\u7FFB\u770B\u81EA\u7136\u7B14\u8BB0\u3002\u300C\u6F2B\u6E38\u300D\u53EF\u4EE5\u5212\u8239\u3001\u8FD1\u770B\u9526\u9CA4\u6216\u9A91\u8F66\uFF0C\u51AC\u5929\u7ED3\u51B0\u65F6\u8BF7\u6539\u8D70\u9646\u8DEF\u3002\u7528\u754C\u9762\u4E0A\u7684\u9760\u5CB8\u3001\u6536\u7AFF\u6216\u4E0B\u8F66\u6309\u94AE\u7ED3\u675F\u6D3B\u52A8\u3002":"Visit your companion or read nature notes. Open Forest Dialogues from the map to explore five retreats and the verse wall.","\u60F3\u9759\u9759\u770B\u98CE\u666F\u5C31\u6309 H \u9690\u85CF\u754C\u9762\uFF0C\u518D\u6309\u4E00\u6B21\u6062\u590D\u3002\u4F11\u606F\u5012\u8BA1\u65F6\u72EC\u7ACB\u8FD0\u884C\uFF0C\u6362\u666F\u548C\u6E38\u73A9\u90FD\u4E0D\u4F1A\u589E\u52A0\u5DE5\u65F6\u3002":"Press H to hide the controls, K for a photo, or Shift+K for a postcard.",\u5C55\u7FFC\u98DE\u884C\u4E0E\u81EA\u52A8\u8FD0\u955C:"Flight and camera","\u5728\u6797\u95F4\u6309 F \u8D77\u98DE\u6216\u964D\u843D\uFF0C\u6309 V \u5207\u6362\u7B2C\u4E00\u548C\u7B2C\u4E09\u4EBA\u79F0\u3002\u652F\u6301 5 \u79CD\u98DE\u884C\u6A21\u5F0F\uFF08\u81EA\u7531 / \u6ED1\u7FD4 / \u5FA1\u98CE / \u5FA1\u5251 / \u5DE1\u6E38\uFF09\uFF1AWASD \u79FB\u52A8\uFF0C\u62D6\u52A8\u8F6C\u5411\uFF0CShift \u52A0\u901F\uFF0C\u7A7A\u683C\u722C\u5347\uFF0CC \u4E0B\u964D\uFF0C[ / ]\uFF08\u6216\u98DE\u884C\u4E2D\u6309 X\uFF09\u5FAA\u73AF\u5207\u6362\u98DE\u884C\u6A21\u5F0F\uFF0C\u677E\u5F00\u6309\u952E\u7A33\u6001\u60AC\u505C\uFF1B\u4ECE\u60AC\u5D16\u6216\u4E91\u7AEF\u5E73\u53F0\u8FB9\u7F18\u8DC3\u4E0B\u81EA\u52A8\u5C55\u7FFC\u6216\u5FA1\u5251\uFF0C\u4F4E\u7A7A\u63A0\u6C34\u4F1A\u6F3E\u8D77\u5C3E\u6D6A\uFF0C\u9760\u8FD1\u767D\u9E64\u7FA4\u53EF\u89E6\u53D1\u4F34\u9E64\u9F50\u98DE\u3002":"F takes off and lands. V changes the camera. Use Space and C to change altitude.","P \u5207\u6362\u81EA\u52A8\u5DE1\u6E38\u3001O \u5207\u6362\u4FEF\u77B0\u3001U \u5207\u6362\u659C\u4FEF\u89C6\uFF08P \u4E0E O \u53EF\u5171\u5B58\uFF09\u3002\u53EF\u5728\u9876\u90E8\u300C\u66F4\u591A \u2192 \u8FD0\u955C\u300D\u5F00\u542F 7 \u6761\u514D\u64CD\u4F5C\u81EA\u52A8\u8FD0\u955C\u8DEF\u7EBF\uFF08\u7A7F\u8D8A\u6668\u96FE / \u73AF\u7ED5\u4E16\u754C\u6811 / \u6CBF\u6CB3\u98DE\u884C / \u8FFD\u9010\u843D\u65E5 / \u4E91\u6D77\u4E4B\u65C5 / \u56DE\u987E\u672C\u5468\u5DE5\u4F5C\u6797\u5730 / \u5C71\u6D77\u5168\u666F\u5DE1\u6E38\uFF09\uFF0C\u6309\u4EFB\u610F\u952E\u3001\u5355\u51FB\u753B\u9762\u3001\u62D6\u52A8\u9F20\u6807\u6216 Esc \u968F\u65F6\u505C\u4E0B\u3002":"P starts a cruise. O looks down and U tilts the view. Change flight modes with [ or ].","\u6309\u4F4F\u9F20\u6807\u53F3\u952E\u62D6\u52A8\u53EF\u73AF\u89C6\u65C5\u4EBA\uFF0C\u53CC\u51FB\u7A7A\u767D\u5904\u6216\u79FB\u52A8\u5373\u53EF\u590D\u4F4D\u3002\u6309 K \u4FDD\u5B58\u65E0\u754C\u9762\u7EAF\u7559\u5F71\uFF0C\u6309 Shift+K \u751F\u6210\u6797\u95F4\u660E\u4FE1\u7247\uFF1B\u53EF\u5728\u300C\u5149\u666F\u300D\u5207\u6362 4 \u6863\u753B\u8D28\uFF08\u6781\u81F4\u7701\u7535 / \u5747\u8861 / \u7CBE\u7F8E / \u7535\u5F71\uFF09\u4E0E 6 \u6863\u5929\u6C14\uFF08\u542B\u300C\u96E8\u540E\u300D\u5F69\u8679\u6C34\u6D3C\uFF09\uFF0C\u5E76\u5728\u300C\u65C5\u4EBA\u300D\u6309\u300C\u5916\u8C8C / \u670D\u9970\u914D\u9970 / \u7FC5\u7FFC\u300D\u81EA\u5B9A\u4E49\u8EAB\u9AD8\u3001\u4F53\u578B\u3001\u670D\u9970\u98CE\u683C\u3001\u5E3D\u9970\u914D\u9970\u4E0E 4 \u79CD\u7FC5\u7FFC\u9020\u578B\u3002":"Right-drag to orbit. Double-click to reset. Change quality and weather under Scene and customize your traveller in the menu.","\u5F00\u653E\u4E16\u754C\u5341\u5927\u533A\u57DF\u3001\u52A8\u4F5C\u3001\u7ED8\u5377\u3001\u9053\u5177\u4E0E\u79D8\u5883":"Explore the valley","\u6309 M \u6216\u70B9\u51FB\u9876\u90E8\u300C\u7ED8\u5377\u300D\u4E0E\u5DE6\u4E0B\u89D2\u5C0F\u5730\u56FE\uFF0C\u5373\u53EF\u6253\u5F00\u300A\u68EE\u65F6\u5C71\u8C37\u7ED8\u5377\u300B\uFF0C\u7EB5\u89C8\u6668\u66E6\u5C71\u8C37\u3001\u6A31\u82B1\u6E56\u7554\u3001\u5E7D\u6DF1\u7AF9\u6D77\u3001\u91D1\u79CB\u9AD8\u539F\u3001\u96EA\u5C71\u6E29\u6CC9\u3001\u6D77\u6EE8\u5C0F\u9547\u3001\u8424\u706B\u6E7F\u5730\u3001\u4E91\u4E0A\u7FA4\u5C9B\u3001\u5730\u4E0B\u4E16\u754C\u4E0E\u53E4\u8001\u9057\u8FF9\u5341\u5927\u5F00\u653E\u533A\u57DF\uFF0C\u4E00\u952E\u98CE\u94C3\u4F20\u9001\u81F3\u5171 21 \u5904\u79D8\u5883\u4E0E\u5730\u6807\uFF0812 \u5904\u539F\u79D8\u5883 + 9 \u5904\u5F00\u653E\u4E16\u754C\u98CE\u7269\u5730\u6807\uFF1A\u6CE1\u6E29\u6CC9\u8D4F\u96EA\u3001\u6D77\u6EE8\u6808\u6865\u770B\u65E5\u843D\u3001\u6E7F\u5730\u591C\u6E38\u89C2\u661F\u3001\u7814\u8BFB\u53E4\u8FF9\u77F3\u7891\uFF09\uFF0C\u8FD8\u53EF\u6309\u65E5\u671F\u8DF3\u8F6C\u5E76\u7BA1\u7406 3 \u5904\u81EA\u5B9A\u4E49\u300C\u5F52\u9014\u98CE\u94C3\u300D\u3002":"M opens the map. Explore ten regions, 21 landmarks and three personal chimes.","\u5728\u5E95\u90E8\u6A21\u5F0F\u680F\u70B9\u51FB\u300C\u52A8\u4F5C\u300D\u6309\u94AE\u6216\u6309 X\uFF0C\u5373\u53EF\u5728\u7B80\u6D01\u4E0E\u5B8C\u6574\u754C\u9762\u4E2D\u4E00\u952E\u5C55\u5F00 7 \u79CD\u6797\u95F4\u4E92\u52A8\u52A8\u4F5C\uFF08\u8E72\u5BDF / \u8349\u5730\u5750 / \u9760\u6811\u8BFB / \u559D\u8336 / \u629A\u6478 / \u62FE\u53F6 / \u773A\u671B\uFF09\uFF0C\u4EFB\u610F\u79FB\u52A8\u952E\u6216 Esc \u5373\u523B\u6253\u65AD\u3002":"Press X for gestures. Moving or pressing Esc stops the action.","\u6B65\u884C\u65F6\u70B9\u5E95\u90E8\u300C\u884C\u56CA\u300D\uFF0C\u98DE\u884C\u65F6\u5165\u53E3\u79FB\u5230\u9876\u90E8\u3002\u5728\u300C\u5149\u666F\u300D\u9009\u62E9\u300C\u5B8C\u6574\u754C\u9762\u300D\u53EF\u4EE5\u5E38\u9A7B\u9053\u5177\u680F\u3002\u6570\u5B57\u952E 1 \u81F3 6 \u4F9D\u6B21\u4E3A\u63D0\u706F\u3001\u7F57\u76D8\u3001\u89C2\u666F\u955C\u3001\u9676\u7B1B\u3001\u7EB8\u98DE\u673A\u548C\u8336\u5E2D\u3002\u843D\u5730\u540E\u53EF\u4EE5\u5439\u9676\u7B1B\uFF0C\u6309 Esc \u6216 4 \u6536\u8D77\u3002":"The pack moves to the top when flying. Keys 1\u20136 select items. Put the ocarina away with 4 or Esc.","\u5165\u53E3\u5904\u662F\u6700\u8FD1\u79CD\u7684\u6811\u3002\u6CBF\u5C0F\u8DEF\u5411\u524D\u5C31\u80FD\u8D70\u8FC7\u8FC7\u53BB\u7684\u65E5\u5B50\uFF0C\u70B9\u51FB\u5E26\u7F16\u53F7\u7684\u6811\u724C\u53EF\u56DE\u770B\u5F53\u5929\u8BB0\u5F55\uFF0C\u5E26 \u2605 \u53F7\u7684\u662F\u5947\u9047\u7A00\u6709\u6811\u3002":"Your latest trees grow near the entrance. Select a numbered tree for its record. A star marks a rare tree.","\u8FD9\u4E00\u5468\u6797\u5F84\u3001\u4F11\u606F\u89C6\u89D2\u4E0E\u6728\u5C4B\u9648\u5217":"Trails and favourite views","\u70B9\u9876\u90E8\u5730\u70B9\u680F\u6253\u5F00\u300C\u79CD\u6811\u65E5\u5386\u300D\uFF0C\u5728\u300C\u8FD9\u4E00\u5468\u957F\u51FA\u7684\u6797\u5F84\u300D\u4E2D\u53EF\u6309\u4ECA\u5929\u3001\u672C\u5468\u3001\u8FD1\u4E03\u65E5\u4E0E\u81EA\u9009\u65E5\u671F\u8303\u56F4\u56DE\u987E\u4E13\u6CE8\u4E0E\u6811\u6570\uFF08\u672A\u6EE1\u4E00\u68F5\u7684\u4E13\u6CE8\u65E5\u4F1A\u6E29\u548C\u6807\u6CE8\uFF09\uFF0C\u8FD8\u53EF\u5F00\u542F\u300C\u6F2B\u6E38\u672C\u5468\u6797\u5F84\u300D\u6CBF\u771F\u5B9E\u6811\u5F71\u6162\u884C\uFF0C\u4EFB\u610F\u79FB\u52A8\u952E\u3001\u62D6\u52A8\u6216 Esc \u968F\u65F6\u505C\u6B62\u3002":"Open Trail to see today, this week, the last seven days or custom dates. Move or press Esc to stop a tour.","\u5728\u300C\u5149\u666F\u300D\u53EF\u8C03\u8282 6 \u6863\u5929\u6C14\u6C1B\u56F4\uFF08\u968F\u5B63 / \u6674\u6717 / \u8584\u96FE / \u8F7B\u96E8 / \u98D8\u96EA / \u96E8\u540E\uFF0C\u96E8\u540E\u53EF\u89C1\u5F69\u8679\u4E0E\u6E7F\u6DA6\u6C34\u6D3C\uFF0C\u8FDB\u6728\u5C4B\u7A97\u5185\u5E72\u723D\u907F\u96E8\u96EA\u4E14\u53EF\u9694\u7A97\u89C2\u96E8\u96EA\uFF0C\u51CF\u5C11\u52A8\u6001\u4FDD\u6301\u9759\u8C27\uFF09\uFF0C\u628A\u5FC3\u4EEA\u673A\u4F4D\u300C\u8BBE\u4E3A\u559C\u6B22\u7684\u89C6\u89D2\u300D\u4EE5\u4FBF\u672C\u673A\u4E00\u952E\u524D\u5F80\u6216\u79FB\u9664\uFF0C\u5E76\u53EF\u6309\u9700\u5F00\u542F\u9ED8\u8BA4\u5173\u95ED\u7684\u300C\u81EA\u7136\u89C2\u5BDF\u300D\u6216\u5F00\u5173\u300C\u8679\u6865\u6ED1\u7FD4\u300D\u3002":"Change weather or save a favourite viewpoint in Scene. Nature encounters are optional.","\u8D70\u8FDB\u6728\u5C4B\u540E\uFF0C\u4E1C\u5899\u7684\u300C\u6728\u5C4B\u5B9E\u4F53\u7EAA\u5FF5\u67B6\u300D\u4F1A\u6309\u56DB\u5B63\u5B89\u653E\u5DF2\u62FE\u53D6\u7684 12 \u4EF6\u81EA\u7136\u4FE1\u7269\uFF0C\u7A7A\u6728\u683C\u9759\u9759\u7559\u767D\uFF1B\u9760\u8FD1\u6309 E \u6216\u5355\u51FB\u5373\u53EF\u7EC6\u770B\u6BCF\u4EF6\u4FE1\u7269\u4E0E\u8BD7\u53E5\u3002":"Visit the shelf on the cabin\u2019s east wall to see seasonal keepsakes.",\u524D\u540E\u5DE6\u53F3\u79FB\u52A8:"Walk in four directions",\u62D6\u52A8\u9F20\u6807:"Drag","\u8F6C\u5934\u548C\u62AC\u5934\uFF08\u53F3\u952E\u73AF\u89C6\u65C5\u4EBA\uFF0C\u53CC\u51FB\u590D\u4F4D\uFF09":"Look around. Right-drag to orbit your traveller.","\u65B9\u5411\u952E / R / T":"Arrows / R / T","\u524D\u540E\u79FB\u52A8\u3001\u5DE6\u53F3\u8F6C\u8EAB\u3001\u62AC\u5934\u6216\u4F4E\u5934":"Move, turn or look up and down",\u5C55\u7FFC\u8D77\u98DE\u6216\u5E73\u7A33\u964D\u843D:"Take off or land","\u5207\u6362\u7B2C\u4E00 / \u7B2C\u4E09\u4EBA\u79F0\u89C6\u89D2":"Switch camera","\u7A7A\u683C / C":"Space / C","\u98DE\u884C\u4E2D\u722C\u5347 / \u4E0B\u964D":"Ascend or descend","\u98DE\u884C\u4E2D\u5207\u6362\u5DE1\u6E38 / \u4FEF\u77B0 / \u659C\u4FEF\u89C6\uFF08P \u4E0E O \u53EF\u5171\u5B58\uFF09":"Cruise, top view or tilted view","[ / ] \u6216 \u98DE\u884C\u4E2D X":"[ / ] or X in flight","\u5FAA\u73AF\u5207\u6362 5 \u79CD\u98DE\u884C\u6A21\u5F0F\uFF08\u81EA\u7531 / \u6ED1\u7FD4 / \u5FA1\u98CE / \u5FA1\u5251 / \u5DE1\u6E38\uFF09":"Switch between flight modes","\u5C55\u5F00\u6216\u6536\u8D77 7 \u79CD\u6797\u95F4\u4E92\u52A8\u52A8\u4F5C\uFF08\u9676\u7B1B\u6F14\u594F\u4E2D\u4E3A\u5546\u97F3\uFF09":"Show or hide gestures","\u6253\u5F00\u300A\u68EE\u65F6\u5C71\u8C37\u7ED8\u5377\u300B\u5927\u5730\u56FE\u4E0E\u98CE\u94C3\u4F20\u9001":"Map and fast travel","\u63D0\u706F / \u7F57\u76D8 / \u89C2\u666F\u955C / \u9676\u7B1B / \u7EB8\u98DE\u673A / \u968F\u5730\u8336\u5E2D":"Lantern, compass, spyglass, ocarina, glider and tea","\u62FF\u51FA\u9676\u7B1B\u5439\u594F\u4E94\u97F3\uFF08\u6309 Esc \u6216 4 \u6536\u8D77\u5E76\u6062\u590D V / B\uFF09":"Play the ocarina. Put it away with 4 or Esc.","Shift + \u79FB\u52A8":"Shift + move",\u5FEB\u8D70\u6216\u98DE\u884C\u52A0\u901F:"Walk or fly faster","E \u6216\u5355\u51FB":"E or click","\u67E5\u770B\u6811\u724C\u3001\u6728\u5C4B\u7EAA\u5FF5\u67B6\u3001\u6572\u53E4\u949F\u3001\u594F\u6C34\u6676\u3001\u62FE\u4FE1\u7269\u6216\u9759\u5750":"Interact with a nearby object","\u8F7B\u6643\u6811\u679D\u843D\u82B1\u53F6 / \u6EAA\u6E56\u8FB9\u6253\u6C34\u6F02":"Shake a tree or skip a stone","\u9EC4\u660F\u4E0E\u591C\u665A\u653E\u6CB3\u706F / \u5B54\u660E\u706F":"Launch a lantern at dusk or night","\u65E0\u754C\u9762\u7559\u5F71 / \u53EF\u9009\u5B57\u6BB5\u6797\u95F4\u660E\u4FE1\u7247":"Photo or postcard",\u8FDB\u6728\u5C4B\u6216\u8FD4\u56DE\u6797\u95F4\u539F\u5904:"Enter or leave the cabin","\u6210\u957F\u6536\u85CF\u3001\u5341\u5927\u533A\u57DF 21 \u5904\u79D8\u5883\u5730\u6807\u4E0E\u62FE\u9057\u518C":"Collection and discoveries",\u51C0\u666F\u9690\u85CF\u6216\u663E\u793A\u754C\u9762:"Toggle the controls",\u8FDB\u5165\u6216\u9000\u51FA\u5168\u5C4F:"Toggle full screen","\u505C\u6B62\u8FD0\u955C\u6216\u6F2B\u6E38\u3001\u6536\u8D77\u9676\u7B1B\u3001\u5173\u95ED\u9762\u677F\u6216\u9000\u51FA\u6F2B\u6B65":"Stop an activity, close a panel or leave the forest",\u4F11\u606F\u65F6\u6765\u6797\u5730\u5750\u5750:"Take a forest break","\u5728\u68EE\u65F6\u7684\u4F11\u606F\u8BBE\u7F6E\u4E2D\u9009\u62E9\u81EA\u52A8\u6F2B\u6B65\u6216\u9759\u5750\u3002\u6F2B\u6B65\u4E0E\u63A2\u7D22\u4E0D\u6539\u52A8\u5DE5\u65F6\u4E0E\u6811\u6570\uFF0C\u4E3B\u8BA1\u65F6\u7167\u5E38\u8FD0\u884C\uFF0C\u4F11\u606F\u5230\u70B9\u540E\u4F1A\u56DE\u5230\u539F\u6765\u7684\u63D0\u9192\u3002":"Choose automatic walks or a seat in Break settings. Exploring leaves your focus history intact. Reminders take priority.","\u6309\u4E0B\u79FB\u52A8\u952E\u53EF\u968F\u65F6\u79BB\u5F00\u9759\u5750\u3001\u81EA\u52A8\u6F2B\u6B65\u6216\u6797\u5F84\u6F2B\u6E38\u3002\u9F20\u6807\u53EA\u5728\u62D6\u52A8\u65F6\u8F6C\u5411\u3002":"Use a movement key to get up or stop a tour. Drag to look around.",\u7B2C\u4E09\u65B9\u7EC4\u4EF6\u8BF4\u660E:"Third-party credits",\u6309\u65E5\u671F\u56DE\u671B\u6811\u6728\u6210\u957F\u6216\u6309\u9879\u76EE\u9AD8\u4EAE\u6797\u5730:"See growth by day or highlight projects.",\u8FD9\u4E00\u5468\u957F\u51FA\u7684\u6797\u5F84:"Your trail this week",\u8FD1\u4E03\u65E5:"7 days",\u81EA\u9009:"Custom",\u659C\u4FEF\u89C6\u6F2B\u6E38:"Tilted view","\u4EC5\u5217\u51FA\u79CD\u4E0B\u6811\u7684\u65E5\u671F\u3002\u5B8C\u6574\u5DE5\u65F6\u548C\u4F11\u606F\u8BB0\u5F55\u5728\u4E3B\u7A97\u53E3\u7684\u6708\u5386\u91CC\u3002":"Only days with trees are listed. Open Calendar to see all focus and rest time."});Object.assign(As,{\u6700\u65B0:"Latest",\u4E2D\u6BB5:"Midpoint",\u6700\u65E9:"First",\u5DF2\u9009:"Selected",\u5730\u6807:"Landmark",\u6F2B\u6E38:"Activities",\u4F19\u4F34:"Companion",\u6EAA\u6865\u6728\u5C4B:"Cabin & creek",\u521D\u5FC3\u6797\u5F84:"First trail",\u6C34\u955C\u843D\u6A31:"Cherry reflections",\u8F7B\u821F\u82B1\u6E7E:"Blossom Bay",\u7FE0\u7BC1\u5C71\u6CC9:"Spring",\u542C\u96E8\u85CF\u4E66:"Rain and books",\u98CE\u8F66\u9EA6\u6D6A:"Windmills",\u8FFD\u98CE\u94F6\u674F:"Ginkgo trees",\u82CD\u677E\u6696\u6CC9:"Warm springs",\u8E0F\u96EA\u8FDC\u773A:"Snow vistas",\u6F6E\u58F0\u706F\u5854:"Tide tower",\u843D\u65E5\u6808\u6865:"Sunset pier",\u66F2\u6865\u8377\u5858:"Lotus pond",\u590F\u591C\u6D41\u8424:"Summer fireflies",\u6D6E\u5C9B\u8679\u6865:"Rainbow bridge",\u7A7F\u4E91\u5929\u7011:"Sky falls",\u661F\u8424\u6676\u6D1E:"Crystal cave",\u5E7D\u6E56\u77F3\u949F:"Underground lake",\u65AD\u95E8\u77F3\u7891:"Stone gate",\u85E4\u8513\u671B\u5854:"Vine tower","\u4ECE\u8FD9\u91CC\u6CBF\u6797\u5F84\u5411\u5317\uFF0C\u7ECF\u8FC7\u6728\u5C4B\u548C\u81EA\u5DF1\u7684\u6811\u6797\uFF0C\u518D\u5F80\u524D\u53EF\u5230\u5341\u4E8C\u79D8\u5883\u3002":"Follow the trail north past the cabin and your trees to the twelve hidden places.","\u6728\u5C4B\u5317\u4FA7\u6797\u5F84\u53F3\u624B\u8FB9\uFF0C\u6CBF\u9752\u77F3\u9636\u4E0A\u5761":"Take the stone steps on the right, north of the cabin.","\u6728\u5C4B\u5317\u4FA7\u6797\u5F84\u5DE6\u624B\u8FB9\uFF0C\u6CBF\u77F3\u5F84\u767B\u9AD8\u5761":"Follow the stone path uphill on the left, north of the cabin.",\u6CBF\u5317\u6BB5\u6797\u5F84\u4E1C\u884C\u5230\u98DE\u7011\u6F6D:"Turn east from the northern trail to the waterfall pool.",\u98DE\u7011\u4EE5\u5317\u7684\u4E1C\u4FA7\u677E\u6797\u7A7A\u5730:"Find the pine clearing north of the falls.",\u5317\u6BB5\u6797\u5F84\u53F3\u4FA7\u7FE0\u7AF9\u5C94\u8DEF:"Take the bamboo path on the right of the northern trail.","\u5317\u6BB5\u6797\u5F84\u897F\u4FA7\u9759\u8C37\uFF0C\u6CBF\u6B65\u77F3\u7A7F\u8FC7\u6797\u7F18":"Take the stepping stones west of the northern trail.",\u6CBF\u6797\u5F84\u5411\u5317:"North along the forest trail",\u6EAA\u7554\u6797\u95F4\u6D45\u6EE9:"Creek shallows",\u843D\u65E5\u6C34\u955C\u4F59\u6656:"Last light on the mirror pool","\u2726 \u5DF2\u62B5\u8FBE":"\u2726 Visited","\u25C7 \u65B0\u533A\u5730\u6807":"\u25C7 Unvisited landmark",\u4E2A\u4EBA\u4FE1\u6807:"Personal chime",\u79CD\u6811\u65E5\u671F:"Planting day",\u8F7B\u5EA6\u6D3B\u52A8:"Activity",\u5E38\u9A7B\u5730\u6807:"Home area",\u6CBB\u6108\u5730\u6807:"Haven",\u7F8E\u4E3D\u5730\u6807:"Vista",\u68A6\u5E7B\u5730\u6807:"Dream",\u58EE\u89C2\u5730\u6807:"Wonder",\u68EE\u65F6:"Forestime","\u8FDB\u5165\u5168\u5C4F\u3000F11":"Full screen F11","\u9000\u51FA\u5168\u5C4F\u3000F11":"Exit full screen F11",\u6797\u95F4\u7559\u5FF5:"A forest memory",\u9E7F\u7FA4:"deer",\u7D2F\u8BA1\u79CD\u6811:"Trees planted",\u968F\u98CE\u800C\u52A8:"Natural",\u6781\u81F4\u7701\u7535:"Eco",\u6E05\u6668\u9E1F\u9E23:"Morning birds",\u5173\u95ED\u58F0\u97F3:"Mute",\u533A\u57DF:"Region",\u56DE\u770B\u4ECA\u5929:"Review today",\u4ECA\u65E5:"Today",\u4E0A\u4E00\u9875:"Previous",\u4E0B\u4E00\u9875:"Next",\u6700\u65B0\u7684\u6811:"Newest trees",\u957F\u4F11\u606F:"Long break",\u5DF2\u9009\u62E9:"Selected",\u6309\u65E5\u671F\u5B9A\u4F4D:"Go to date",\u79CD\u6811\u65F6\u7684\u5DE5\u4F5C:"Work session",\u663E\u793A\u68EE\u6797:"Show forest",\u7EFF\u610F:"Green",\u67E5\u770B\u8BE6\u60C5:"Details",\u8FD4\u56DE\u6797\u5730:"Forest",\u5B8C\u6210:"Done",\u5B8C\u6210\u4E86:"Done",\u8C03\u6574\u4ECA\u65E5\u6807\u7B7E:"Edit tags",\u5F53\u524D\u4F1A\u8BDD:"This session",\u81EA\u52A8\u5DE1\u6E38\u4E2D:"Cruising",\u505C\u6B62\u5DE1\u6E38:"Stop cruise",\u663E\u793A\u9762\u677F:"Show controls",\u81EA\u52A8\u6F2B\u6B65\u4E2D:"Walking",\u5DF2\u5207\u6362\u4E3A\u81EA\u7531\u884C\u8D70:"Free walk",\u81EA\u52A8\u9009\u62E9:"Auto",\u7ED3\u675F\u4F11\u606F:"End break",\u8336\u684C:"Tea table",\u6797\u95F4\u4E66\u9662:"Academy",\u4E91\u7AEF\u6F2B\u6B65:"Sky walk","\u6309 F \u5C55\u7FFC\u98DE\u56DE\u5C71\u8C37":"F to return to the valley",\u6797\u4E2D\u5C0F\u5F84:"Woodland path",\u5B8C\u6210\u4E13\u6CE8:"Finish focus",\u5F00\u59CB\u5DE5\u4F5C:"Start work",\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\u5E76\u540C\u6B65\u5230\u4E09\u7EF4\u6797\u5730:"Settings saved and applied to the forest."});var Ln=Object.freeze({x:-6.37,y:1.53,z:-2.3,yaw:.68,w:4.26,h:2.537}),Rs=Object.freeze({x:0,y:.553,z:.28,w:.421,h:.322}),Ps=Object.freeze({x:0,y:.557,z:.307,w:.394,h:.424}),H2=Object.freeze({x:73.49,z:-76.34,yaw:.145,scale:.61}),ji=Math.PI;function wo(n,e,t,i,r,s,a){let l=document.createElement("canvas");l.width=s,l.height=a,r(l.getContext("2d"),s,a);let c=new Nt(l);c.colorSpace=et,c.anisotropy=4;let o=new Je(new ut(e,t),new st({map:c,toneMapped:!1}));return o.name=i,o.userData.ownMaterial=!0,o.userData.noOcclude=!0,n.add(o),o}function _t(n,e,t,i,r){n.beginPath(),n.moveTo(e,t),n.lineTo(i,r),n.stroke()}function Eo(n,e,t,i){n.save(),n.translate(e,t),n.scale(i,i),n.rotate(.19),n.strokeStyle="#426c5863",n.fillStyle="#446c5549";for(let r=0;r<6;r++){let s=-113*r;n.lineWidth=12-r,n.lineCap="round",_t(n,0,s,0,s-104),n.lineWidth=5,_t(n,-7,s-107,7,s-107);let a=r%2?-1:1;n.lineWidth=2,n.beginPath(),n.moveTo(0,s-3),n.quadraticCurveTo(a*26,s-45,a*104,s-87),n.stroke();for(let l=0;l<6;l++)n.save(),n.translate(a*(44+l*10),s-48-l*6),n.rotate(a*(.28+l*.38)),n.beginPath(),n.moveTo(0,0),n.quadraticCurveTo(14,-42,-3,-100+l*4),n.quadraticCurveTo(-13,-40,0,0),n.fill(),n.restore()}n.restore()}var wd=xi.map(n=>[...n].filter(e=>!/[\s，。“”]/u.test(e)));function Ed(n,e,t,i){n.save(),n.scale(e/2016,t/1200);let r=n.createLinearGradient(110,0,1680,1200);r.addColorStop(0,i?"#968b69":"#cec6a1"),r.addColorStop(.44,i?"#ddd09e":"#f6e7be"),r.addColorStop(1,i?"#a69e77":"#c6c9a1"),n.fillStyle=r,n.fillRect(0,0,2016,1200);let s=ht(1874);for(let l=0;l<2860;l++)n.fillStyle=l%2?"#4b614022":"#faf5c54a",n.fillRect(2016*s(),1200*s(),s()*6,s()*3.2);Eo(n,88,1332,.92),Eo(n,2034,640,-.71),n.strokeStyle="#586949",n.lineWidth=4,n.strokeRect(23,23,1970,1154),n.lineWidth=1.3,n.strokeRect(35,35,1946,1130),n.textAlign="center",n.textBaseline="middle";let a=(l,c,o,h,d=!1)=>{n.font=(d?"bold ":"")+h+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif',n.fillStyle="#fbefd2",n.fillText(l,c+1.7,o+2),n.fillStyle="#273b33",n.fillText(l,c,o)};[..."\u4E50\u662F\u5FC3\u4E4B\u672C\u4F53"].forEach((l,c)=>a(l,1877,158+c*134,111,!0));for(let l=0;l<7;l++){let c=1646-l*226,o=wd[l],h=Math.ceil(o.length/2);n.strokeStyle="#29493355",n.lineWidth=1.1,_t(n,c+113,76,c+113,1119),o.forEach((d,u)=>{let p=u>=h?1:0;a(d,c+(p?-47:47),140+(u-p*h)*84,74,!0)}),n.fillStyle="#984832",n.beginPath(),n.arc(c-47,140+(o.length-h-1)*84+58,5,0,_e),n.fill()}n.strokeStyle="#636e59",_t(n,177,76,177,1119),[..."\u7B54\u9646\u539F\u9759\u4E66"].forEach((l,c)=>a(l,103,117+68*c,56)),[..."\u738B\u9633\u660E"].forEach((l,c)=>a(l,103,544+68*c,56)),n.fillStyle="#a34430",n.fillRect(1840,944,81,126),n.strokeStyle="#f8e0b7",n.lineWidth=1.8,n.strokeRect(1845,949,71,116),n.fillStyle="#f8e0b7",n.font="bold 46px KaiTi,serif",n.fillText("\u7AF9",1881,985),n.fillText("\u5F71",1881,1034),n.restore()}function Cm(n,e=!1,t=!1,i=!1){let{w:r,h:s,y:a}=Ln,l=new Yt,c=new mt(51984),o=ht(1843);l.name="BambooJoyStone",n.add(l);let h="#6a7866",d="#526152",u="#5d7a48",p="#cfb27e";c.box(0,.021,0,r+.71,.425,1.02,d),c.box(0,.174,0,r+.52,.15,.82,h),c.box(0,a,-.07,r+.21,s+.15,.429,h),c.box(0,a,.156,r+.08,s+.08,.049,p),c.box(0,a+s/2+.073,-.052,r+.334,.131,.651,d);for(let m=0;m<19;m++)c.ell((o()-.5)*(r+.18),a+s/2+.133,-.04+o()*.14,o()*.36+.065,.064,.135,Ie("#5d723c","#94aa65",o()),[0,o()*.65,.03]);for(let m of[-1,1])for(let g=0;g<8;g++){let x=.11+o()*.24;c.ell(m*(r*.44+o()*.66),.068,.47+o()*.28,x,x*1.13,x*.79,Ie(d,u,o()),[0,o()*3,o()*.3])}let f=c.mesh(l,new kt({vertexColors:!0,side:tt}),!t,!0);f.userData.ownMaterial=!0,f.userData.noOcclude=!0;let v=wo(l,r,s,"YangmingInscription",(m,g,x)=>Ed(m,g,x,e),i?756:1008,i?450:600);return v.position.set(0,a,.184),{frame:l,slab:v,night:e}}function Ad(n,e,t,i,r){let{x:s,y:a,z:l,w:c,h:o,yaw:h}=Ln,d=n.stele=Cm(n.scene,i,r);d.frame.position.set(s,0,l),d.frame.rotation.y=h,d.frame.updateMatrixWorld(!0);let u=d.highlight=new Je(new ut(220/2016*c,.884*o),new st({color:"#ae642c",transparent:!0,opacity:.175,depthWrite:!1,toneMapped:!1}));u.name="JoySelection",d.frame.add(u),u.position.set(0,a,.193),u.visible=!1;let p=ht(97721),f=(v,m,g)=>[s+v*Math.cos(h)+g*Math.sin(h),m,l-v*Math.sin(h)+g*Math.cos(h)];for(let v=0;v<(r?20:36);v++){let m=(p()-.5)*8.3,g=-.8-2*p(),x=4+5*p(),y=(p()-.5)*2,M=Ie("#3e5c41","#738d47",p());for(let A=0;A<8;A++){let S=A/8,R=f(m+S*y,S*x-.3,g),L=f(m+(S+.125)*y,(S+.125)*x-.3,g);if(e.branch(R,L,.074-.024*S,.065-.03*S,M,6),e.tube(L[0],L[1],L[2],.091-.024*S,.057,.086-.024*S,"#a4ad66",6),L[1]<2.93)continue;let I=p()>.5?1:-1,H=m+(S+.125)*y,J=f(H+I*1.15,L[1]+.29,g+.21);e.branch(L,J,.019,.01,M,4);for(let G=0;G<7;G++){let te=.34+G*.106,O=H+I*te*1.15,U=L[1]+.29*te,B=f(O,U,g+te*.21),Y=f(O+I*(.18+p()*.34),U+(G%2?.22:-.23),g+te*.21+p()*.25);e.tri(B,f(O+I*.135,U+.074,g+te*.21-.082),Y,Ie("#3e6846","#aac269",p()))}}}for(let v of[-1,1]){let[m,,g]=f(v*2.765,0,.6);e.tube(m,.45,g,.143,1.22,.086,"#8c8b75",7),e.tube(m,.891,g,.31,.162,.23,"#697463",7),t.tube(m,1.174,g,.148,.425,.159,i?"#ffd278":"#f7dfac",7),e.tube(m,1.533,g,.39,.276,.05,"#344641",7),n.glows.push([m,1.174,g,i?1.82:.87])}for(let v=0;v<9;v++){let m=v/8;e.ell(-1.33+m*(s+3.04),.071,-1-.45*m+.22*Math.sin(m*ji),.398,.089,.335,Ie("#7e907a","#afae8f",p()),[.02,m,.04])}}function Ao(n,e=-1,t=!1){let i=n?.stele;if(!i)return;if(!i.sharp&&e>=0){let s=i.slab.material.map;s.image.width=2016,s.image.height=1200,Ed(s.image.getContext("2d"),2016,1200,i.night),i.slab.material.map=new Nt(s.image),i.slab.material.map.colorSpace=et,i.slab.material.map.anisotropy=4,i.sharp=!0,s.dispose()}let r=i.highlight;r.visible=e>=0&&e<xi.length,r.visible&&(r.position.x=((1646-e*226)/2016-.5)*Ln.w,r.material.opacity=t?1:.17,r.material.color.set(t?"#426348":"#c5762b"))}function Rm(n,e,t){let i="#294759",r="#182f42",s="#ae733d";n.strokeStyle=s,n.lineWidth=3,n.strokeRect(37,34,1246,932),n.lineWidth=1.3,n.strokeRect(52,49,1216,902),n.textAlign="left",n.fillStyle=i,n.font="bold 43px Georgia,serif",n.fillText("I. KANT",95,128),n.textAlign="right",n.font="italic 40px Georgia,serif",n.fillText(e.folio,1221,126),n.strokeStyle=s,n.lineWidth=2,_t(n,94,166,1225,166),_t(n,94,793,1225,793),n.save(),n.translate(244,475);for(let l of[71,111,138,151])n.beginPath(),n.arc(0,0,l,0,_e),n.stroke();for(let l=0;l<48;l++){let c=l*_e/48,o=l%4?137:111;_t(n,o*Math.sin(c),o*Math.cos(c),151*Math.sin(c),151*Math.cos(c))}n.strokeStyle=i,n.lineWidth=3;for(let l=0;l<4;l++)n.beginPath(),n.ellipse(0,0,112,53,l*ji/4,0,_e),n.stroke();for(let l=0;l<8;l++)n.save(),n.rotate(l*ji/4),n.fillStyle=l%2?s:i,n.beginPath(),n.moveTo(0,0),n.lineTo(-12,-21),n.lineTo(0,l%2?-49:-88),n.lineTo(12,-21),n.fill(),n.restore();n.restore();function a(l,c,o,h,d){n.font=o,n.textAlign="left",n.fillStyle=h;let u=/[\u3400-\u9fff]/.test(l),p=n.measureText(l).width,f=u&&p>763?Math.min(763,p*.56):763,v=[],m="";for(let x of l.match(/[^\s\u3400-\u9fff]+\s*|[\u3400-\u9fff]/g)||[])m&&n.measureText(m+x).width>f&&!/^[，。！？]/.test(x)&&(v.push(m.trim()),m=""),m+=x,u&&/，$/.test(x)&&p>763&&n.measureText(m).width>p*.29&&(v.push(m.trim()),m="");m&&v.push(m.trim());let g=Math.min(d,244/v.length);v.forEach((x,y)=>n.fillText(x,442,c+(y-(v.length-1)/2)*g,770))}a(e.de||e.en,360,"italic 49px Georgia,serif",r,65),n.strokeStyle=s,n.lineWidth=2,_t(n,444,496,523,496),a(Cs(e.zh,e.en),641,'43px Georgia,KaiTi,"Microsoft YaHei UI",serif',i,65),n.textAlign="left",n.fillStyle=r,n.font='italic 36px Georgia,"Microsoft YaHei UI",serif',n.fillText(Cs(e.source,e.sourceEn),94,885,952),n.fillStyle=i,n.textAlign="right",n.font="bold 37px Georgia,serif",n.fillText("0"+(t+1)+" / 03",1228,886)}function Cd(n,e,t,i,r,s){let a=Pr[i][r],l=i===2;n.save(),n.scale(e/1320,t/1e3);let c=n.createLinearGradient(0,0,1320,720);c.addColorStop(0,s?"#ecce96":"#edd6a6"),c.addColorStop(.35,s?"#f8e7bf":"#fff0d6"),c.addColorStop(1,s?"#d8b27b":"#f1dbb8"),n.fillStyle=c,n.fillRect(0,0,1320,1e3);let o=ht(12147);for(let v=0;v<4e3;v++)n.fillStyle=v%2?"#794f2719":"#f2dbad59",n.fillRect(o()*1320,o()*1e3,o()*9+.5,1);if(i===4){Rm(n,a,r),n.restore();return}let h=l?"#225857":"#863c2a",d=l?"#122f39":"#253752";if(n.strokeStyle="#8f6e4482",n.lineWidth=3,n.strokeRect(37,34,1246,932),n.fillStyle=h,n.font="bold 42px Georgia,serif",n.textAlign="left",n.fillText(l?"B. DE SPINOZA":"B. RUSSELL",91,119),n.textAlign="right",n.font="italic 38px Georgia,serif",n.fillText(a.folio,1221,118),n.strokeStyle=h,n.lineWidth=3,_t(n,87,151,1232,151),n.strokeStyle=h,n.lineWidth=3.8,l){for(let v of[-1,1])n.beginPath(),n.ellipse(210,468,99,172,0,0,_e),n.stroke(),_t(n,68,468+95*v,205,468+95*v),_t(n,205,468+95*v,359,468);n.setLineDash([10,8]),_t(n,65,468,378,468),_t(n,210,247,210,703),n.setLineDash([])}else{for(let v of[-1,1])n.beginPath(),n.arc(201,449+67*v,113,0,_e),n.stroke(),_t(n,81,449,317,449);n.fillStyle=h,n.font="italic 41px Georgia,serif",n.textAlign="center",n.fillText("A",202,337),n.fillText("B",202,585)}n.textAlign="left",n.font='italic 63px Georgia,"Times New Roman",serif',n.fillStyle=d;let u=[],p="";for(let v of a.en.split(" ")){let m=p?p+" "+v:v;p&&n.measureText(m).width>794?(u.push(p),p=v):p=m}p&&u.push(p);let f=Math.min(93,496/u.length);n.fillStyle="#b2864c",n.font="italic 161px Georgia,serif",n.fillText("\u201C",399,303),n.font='italic 63px Georgia,"Times New Roman",serif',n.fillStyle=d,u.forEach((v,m)=>n.fillText(v,406,541+(m-(u.length-1)/2)*f,803)),n.strokeStyle=h,n.lineWidth=2,_t(n,87,808,1232,808),n.font="italic 39px Georgia,serif",n.fillStyle=h,n.fillText(a.sourceEn,89,899,904),n.textAlign="right",n.font="bold 38px Georgia,serif",n.fillText("0"+(r+1)+" / 03",1232,899),n.restore()}function Co(n,e,t,i,r){let{x:s,y:a,z:l,w:c,h:o}=Rs,h=t===2,d=t===4?"#253a4f":h?"#2d5c57":"#783729",u=new Yt;n.scene.add(u),u.name="ReadingDesk",u.position.set(s,a,l),u.rotation.y=h?.034:-.034;let p=n.paper=wo(u,c,o,"ReadingLeaf",(f,v,m)=>Cd(f,v,m,t,0,i),r?660:1320,r?500:1e3);p.rotation.x=-ji/2,p.userData.index=t,p.userData.night=i,p.userData.page=0,u.updateMatrixWorld(!0),e.box(s,a-.007,l,c+.026,.009,o+.026,d,[0,u.rotation.y,0]);for(let f of[-1,1])e.box(.033*f,a-.004,l+.171,.023,.003,.038,"#ceac6d",[0,.05,0]);e.box(s-.002,a-.003,l+.002,c,.003,o+.003,"#dbc399",[0,u.rotation.y+.014,0]);for(let f of[-1,1])e.ell(s+.196*f,a+3e-4,l-.148,.009,.002,.009,"#ba8f4f")}function Wc(n,e){let t=n?.paper;if(!t||t.userData.page===e||!Pr[t.userData.index]?.[e])return;let i=t.material.map.image;Cd(i.getContext("2d"),i.width,i.height,t.userData.index,e,t.userData.night),t.userData.page=e,t.material.map.needsUpdate=!0}function Rd(n,e,t,i=1){n.save(),n.translate(e,t),n.scale(i,i),n.rotate(-.045),n.fillStyle="#a94028",n.fillRect(-48,-46,96,94),n.strokeStyle="#f0c692",n.lineWidth=3,n.strokeRect(-42,-40,84,82),n.font="bold 35px KaiTi,STKaiti,serif",n.fillStyle="#ffe1b2",n.textAlign="center",n.textBaseline="middle",n.fillText("\u7AF9",0,-16),n.fillText("\u5F71",0,20),n.restore()}function Pm(n,e,t,i){n.save(),n.scale(e/464,t/1200);let r=n.createLinearGradient(0,0,464,0);r.addColorStop(0,"#103b37"),r.addColorStop(.52,i?"#42604c":"#35645a"),r.addColorStop(1,"#13372f"),n.fillStyle=r,n.fillRect(0,0,464,1200);let s=ht(7346);for(let a=0;a<640;a++){n.strokeStyle=a%2?"#ecd79f12":"#27463622",n.lineWidth=.8+s()*1.4;let l=1200*s();_t(n,0,l,464,l+.34)}n.strokeStyle="#c79c59",n.lineWidth=4,n.strokeRect(16,14,432,1172),n.lineWidth=2,n.strokeRect(26,24,412,1152),n.fillStyle="#f9ebc5",n.fillRect(194,71,189,789),n.strokeStyle="#c29851",n.lineWidth=4,n.strokeRect(202,80,173,771),n.fillStyle="#34382b",n.font="bold 122px KaiTi,STKaiti,SimSun,serif",n.textBaseline="middle",n.textAlign="center",[..."\u7B54\u9646\u539F\u9759\u4E66"].forEach((a,l)=>n.fillText(a,288,194+l*139)),n.font="61px KaiTi,STKaiti,SimSun,serif",n.fillStyle="#f3db9b",[..."\u9633\u660E\u624B\u672D"].forEach((a,l)=>n.fillText(a,107,564+l*71)),Rd(n,319,1069,1.28),n.restore()}function Pd(n,e,t,i,r,s){n.save(),n.scale(e/1200,t/1290);let a=n.createLinearGradient(0,0,1150,1210);a.addColorStop(0,i?"#d4b484":"#e9d6a9"),a.addColorStop(.45,i?"#f1dfb3":"#fff6db"),a.addColorStop(1,i?"#e5c691":"#efdaaa"),n.fillStyle=a,n.fillRect(0,0,1200,1290);let l=ht(9814+r);for(let f=0;f<5800;f++)n.fillStyle=f%2?"#74442114":"#fffdf18c",n.fillRect(1200*l(),1290*l(),1+l()*8,.8+l()*.9);n.strokeStyle="#96582c80",n.lineWidth=2.2,n.strokeRect(37,51,1126,1188),n.lineWidth=1,n.strokeRect(47,61,1106,1168);for(let f=0;f<5;f++)n.strokeStyle="#a061364a",_t(n,264+f*189,62,264+f*189,1228);n.save(),n.globalAlpha=.52,Eo(n,60,1366,1.15),n.restore(),n.save(),n.globalAlpha=.3,Eo(n,1213,458,-.66),n.restore();for(let f of[424,856]){let v=n.createLinearGradient(0,f-45,0,f+33);for(let[m,g]of[[0,"#6d4b2200"],[.51,"#a6672f12"],[.556,"#86532429"],[.59,"#fff9d582"],[1,"#fff9d500"]])v.addColorStop(m,g);n.fillStyle=v,n.fillRect(0,f-45,1200,80)}let c='px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif';n.textAlign="center",n.textBaseline="middle",n.font="64"+c,n.fillStyle="#686246",[..."\u539F\u9759"].forEach((f,v)=>n.fillText(f,1098,155+v*76)),n.fillStyle="#a94a2d",n.beginPath(),n.arc(1097,316,6,0,_e),n.fill();let o=xi[r],h=wd[r],d=Math.ceil(h.length/7),u=Math.ceil(h.length/d),p=0;for(let f of o){if(/[，。“”]/u.test(f)){if(s)continue;let g=f==="\u201C"?p:p-1,x=g%u,y=925-Math.floor(g/u)*189,M=176+x*148;if(n.fillStyle="#ab3a23",n.strokeStyle=n.fillStyle,n.lineWidth=3.3,f==="\u201C"||f==="\u201D"){let A=f==="\u201C"?66:-66,S=f==="\u201C"?-66:66;_t(n,y+A,M+S,y+A-Math.sign(A)*25,M+S),_t(n,y+A,M+S,y+A,M+S-Math.sign(S)*25)}else n.beginPath(),n.arc(y+55,M+66,7,0,_e),f==="\u3002"?n.stroke():n.fill();continue}let v=925-Math.floor(p/u)*189,m=176+p%u*148;n.save(),n.translate(v+l()*4-2,m+l()*5-2),n.rotate(.042*(l()-.5)),s?(n.fillStyle="#b9ac86",n.beginPath(),n.arc(0,0,7,0,_e),n.fill()):(n.fillStyle="#2f372c",n.font="bold "+Math.round(119+l()*5)+c,n.fillText(f,0,0)),n.restore(),p++}n.fillStyle="#3d4939",n.font="75"+c,[..."\u738B\u5B88\u4EC1"].forEach((f,v)=>n.fillText(f,154,653+88*v)),Rd(n,153,969,1.15),n.fillStyle="#825835",n.font="46"+c,n.fillText("\u7B2C"+"\u4E00\u4E8C\u4E09\u56DB\u4E94\u516D\u4E03"[r]+"\u7B3A",593,1166),n.restore()}function Id(n,e,t,i){let{x:r,y:s,z:a,w:l,h:c}=Ps,o=new Yt;o.name="BambooCorrespondence",n.scene.add(o);let h=.029;for(let M=0;M<3;M++)e.box(r+.002-M*.002,s-.01+M*.0025,a+.002+M*.001,l,.002,c,M===1?"#c0a26e":"#e5c890",[0,h+.018*(M-1),0]);e.box(-.034,s-.009,a+.236,.023,.003,.1,"#a13a25",[0,.026,0]);let d=n.letter=wo(o,l,c,"ReplyToLu",(M,A,S)=>Pd(M,A,S,t,0,!1),i?704:1200,i?757:1290);d.userData.night=t,d.userData.page=0,d.userData.conceal=!1,d.position.set(r,s,a),d.rotation.set(-ji/2,0,h);let u=new ut(l,c,8,30),p=u.attributes.position;for(let M=0;M<p.count;M++){let A=p.getX(M)/l+.5,S=p.getY(M)/c+.5,R=.012*Math.pow(Math.max(0,A-S-.74)/.26,2);p.setZ(M,.0025*Math.sin(3*ji*S)+.0011*(A-.5)+R)}u.computeVertexNormals(),d.geometry.dispose(),d.geometry=u;let f=-.295,v=.27,m=.119,g=.309,x=.102;e.box(f,.539,v,m+.003,.012,g+.003,"#273e30",[0,x,0]);let y=n.letterSleeve=wo(o,m,g,"ReplySleeve",(M,A,S)=>Pm(M,A,S,t),i?232:464,i?600:1200);y.position.set(f,.546,v),y.rotation.set(-ji/2,0,x);for(let M=-1;M<=1;M++)e.box(f+.009,.549,v+.085+M*.005,m+.004,.005,.005,M?"#933b2b":"#df8d4c",[0,x,0]);e.ell(f-.036,.553,v+.09,.014,.006,.012,"#dba44e"),e.box(.004,.567,.112,.259,.015,.021,"#90a481",[0,h,0]),e.box(.004,.575,.112,.23,.003,.011,"#c5d4a9",[0,h,0]);for(let M of[-1,1])e.box(.004+.116*M,.567,.112-.003*M,.017,.017,.024,"#b3914f",[0,h,0]);o.updateMatrixWorld(!0)}function Ro(n,e,t=!1){let i=n?.letter;if(!i)return;let r=i.userData,s=e<0?0:e;if(!xi[s]||r.page===s&&r.conceal===t)return;let a=i.material.map,l=a.image;Pd(l.getContext("2d"),l.width,l.height,r.night,s,t),r.page=s,r.conceal=t,a.needsUpdate=!0}function Ld(n,e,t){if(n.letter&&(e.intersectObject(n.letter,!1).length||e.intersectObject(n.letterSleeve,!1).length))return"letter";if(n.stele){let i=e.intersectObject(n.stele.slab,!1)[0];if(i){let r=Math.round((1646-2016*i.uv.x)/226);return t==="stele"&&r>=0&&r<7?"joy:"+r:"stele"}}return n.paper&&e.intersectObject(n.paper,!1).length?"paper":null}var Bt=Math.PI,Dd=Bt/2,We=Math.cos,Be=Math.sin,wt="#142e39",$n="#2f635d",Im="#457c74",Ot="#e2d4af",Lr="#b5aa91",Re="#ca9045",Qn="#905626",Dn="#f6d98a",Un="#223e48",yt="#653522",an="#3e241d";function Po(n,e,t,i,r,s,a,l,c,o,h=!1){let d=document.createElement("canvas");d.width=l,d.height=c,o(d.getContext("2d"),l,c);let u=new Nt(d);u.colorSpace=et,u.anisotropy=4;let p=new Je(h?new pr(s/2,64):new ut(s,a),new st({map:u,toneMapped:!1}));return p.position.set(t,i,r),p.name=e,n.add(p),p}function Gt(n,e,t,i=!1){n.beginPath(),e.forEach(([r,s],a)=>a?n.lineTo(r,s):n.moveTo(r,s)),i?(n.fillStyle=t,n.fill()):(n.strokeStyle=t,n.stroke())}function sn(n,e,t,i,r,s=!1){n.beginPath(),n.arc(e,t,i,0,_e),s?(n.fillStyle=r,n.fill()):(n.strokeStyle=r,n.stroke())}function Dr(n,e,t,i,r,s,a){let l=e(t);for(let c=1;c<=r;c++){let o=e(t+(i-t)*c/r);n.branch(l,o,s,s,a,5),l=o}}function _i(n,e,t,i,r,s,a,l=36){Dr(n,c=>[e+r*We(c),t+r*Be(c),i],0,_e,l,s,a)}function jc(n,e,t,i,r,s=Re){for(let a=0;a<8;a++){let l=a*Bt/4,c=a%2?.57:1,o=[e+r*c*We(l),t+r*c*Be(l),i],h=[e,t,i+r*.27];for(let d of[-1,1])n.tri(h,o,[e+r*.26*We(l+d*Bt/8),t+r*.26*Be(l+d*Bt/8),i],d>0?s:Dn)}}function Lm(n,e){n.save(),n.scale(e/512,e/512);let t=n.createRadialGradient(220,185,2,244,231,308);t.addColorStop(0,"#364c61"),t.addColorStop(.76,"#152e42"),t.addColorStop(1,"#1a1e32"),n.fillStyle=t,n.fillRect(0,0,512,512),n.lineWidth=4;for(let i of[241,212,150,145,120])sn(n,256,256,i,"#e0be77");n.font="bold 38px Georgia,serif",n.textBaseline="middle",n.textAlign="center";for(let[i,r]of["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"].entries()){n.fillStyle="#ffdfa4";let s=i*_e/12;n.fillText(r,256+Be(s)*181,256-We(s)*181)}for(let i=0;i<60;i++){let r=i*_e/60;n.lineWidth=i%5?1.9:5.3,Gt(n,[218,236].map(s=>[256+Be(r)*s,256-We(r)*s]),"#f2c975")}n.lineWidth=10,n.lineCap="round";for(let[i,r]of[[-.88,113],[1.05,167]])Gt(n,[-24,r].map(s=>[256+Be(i)*s,256-We(i)*s]),"#fce8ac"),sn(n,256+Be(i)*r*.78,256-We(i)*r*.78,10,"#fce8ac",!0);sn(n,256,256,17,"#e2af50",!0),sn(n,256,256,7,"#472a1b",!0),n.restore()}function Ud(n,e,t,i,r,s,a,l){let c=s/2,o=i+a-c,h=l?"#ffcd77":"#91b4ba";n.box(t,i+(a-c)/2,r,s+.21,a-c+.21,.19,Ot),e.box(t,i+(a-c)/2,r+.11,s,a-c,.04,h);for(let d=0;d<12;d++){let u=p=>[t+We(p*Bt/12)*c,o+Be(p*Bt/12)*c,r+.14];e.tri([t,o,r+.14],u(d),u(d+1),h),d%3===0&&n.branch([t,o,r+.16],u(d),.021,.021,wt,4)}Dr(n,d=>[t+c*We(d),o+c*Be(d),r+.16],0,Bt,16,.091,Ot);for(let d of[-1,0,1])n.box(t+d*c,(i+o)/2,r+.165,d?.087:.054,a-c,.086,d?wt:Un);for(let d=0;d<4;d++)n.box(t,i+(a-c)*d/3,r+.17,s,.048,.09,Un);n.box(t,i-.083,r+.09,s+.37,.148,.4,Ot),n.box(t,i-.185,r+.04,s+.15,.059,.304,Re)}function Nd(n,e,t,i,r,s){let a=ht(53184),l=-9.95,c=-6.48,o="#bf8352",h="#99553c";n.anchors.door=[0,2.24,-5.97,1.75],e.box(0,.28,l,13.81,.96,8.28,"#76685d"),e.box(0,.746,l,14.19,.217,8.46,Lr),e.box(0,.868,l,14.27,.115,8.5,Ot);for(let f=0;f<6;f++){let v=-3.48-f*.414,m=.187+f*.142;e.box(0,m-.218,v,4.76-f*.143,.43,.64,Ie("#868072",Lr,a())),e.box(0,m,v,4.87-f*.143,.08,.668,Ot)}for(let f of[-1,1]){let v=f*4.81,m=l+2.78;e.box(v,2.728,l,3.81,3.66,5.56,h);for(let g=0;g<3;g++){let x=l-1.87+g*1.87;e.box(v+f*1.93,2.765,x,.084,2.515,1.25,Ot),t.box(v+f*1.986,2.765,x,.047,2.292,1.078,i?"#ffb45b":"#739a9e");for(let y=-2;y<=2;y++)e.box(v+f*2.017,2.765+y*.419,x,.065,.052,1.13,wt);e.box(v+f*2.019,2.765,x,.067,2.365,.048,wt)}for(let g of[-1,1]){Ud(e,t,v+g*.91,1.522,m+.045,1.09,2.403,i);for(let x=0;x<13;x++)e.box(v+g*1.775,1.1+x*.267,m,.294+x%2*.18,.232,.19,Lr)}for(let[g,x,y,M]of[[1.14,.25,.11,Lr],[4.278,.16,.24,Ot],[4.51,.215,.4,wt],[4.657,.112,.54,Re]])e.box(v,g,l,3.81+y,x,5.56+y,M);for(let g of[-1,1]){e.quad([v-2.29,4.708,l+g*3.22],[v+2.29,4.708,l+g*3.22],[v+1.635,5.899,l+g*.544],[v-1.635,5.899,l+g*.544],$n),e.quad([v+g*2.29,4.708,l+3.22],[v+g*2.29,4.708,l-3.22],[v+g*1.635,5.899,l-.544],[v+g*1.635,5.899,l+.544],Im);for(let x=0;x<10;x++)e.beam([v-2.25+x*.5,4.72,l+g*3.22],[v-1.616+x*.359,5.91,l+g*.544],.036,.04,"#315654")}e.box(v,5.941,l,3.33,.105,1.18,wt),e.box(v+f*.91,5.81,l-1.08,.677,2.61,.805,h),e.box(v+f*.91,7.088,l-1.08,.908,.24,1.004,Ot);for(let g=0;g<4;g++){let x=f*(2.91+.96*g),y=-5.18+.23*We(g);e.tube(x,.39,y,.463,.78,.614,"#86533b",8),e.tube(x,.726,y,.643,.147,.643,Ot,8),e.ell(x,1.11,y,.654,.67,.65,Ie("#264535","#477547",a()),[0,a(),.17],0,!0)}for(let g=0;g<11;g++){let x=f*(3.48+a()*3.13),y=-4.37+a()*1.14,M=s(x,y);e.ell(x,M+.16,y,.425,.34,.52,Ie("#274044","#698642",a()));let A=g%2?"#e37c50":"#ece3a2";for(let S=0;S<4;S++)e.ell(x+a()*.42-.21,M+.407+a()*.08,y+a()*.41-.205,.08,.075,.08,A)}}e.box(0,3.05,l,6.19,4.31,6.94,o);for(let[f,v,m,g]of[[1.15,6.33,.38,Lr],[4.86,6.55,.24,Ot],[5.16,6.82,.251,Un],[5.31,6.99,.104,Re]])e.box(0,f,l+.21,v,m,v+1.19,g);for(let f of[-1,1]){Ud(e,t,f*1.92,1.47,c+.033,.992,2.745,i);for(let g of[1.24,2.643]){let x=f*g;e.tube(x,2.871,-5.71,.179,3.853,.147,Ot,10);for(let[y,M,A]of[[1.078,.319,.288],[1.31,.245,.113],[4.592,.208,.135],[4.706,.313,.122]])e.tube(x,y,-5.71,M,A,M,Lr,10);for(let y of[1.4,4.49])e.tube(x,y,-5.71,.192,.062,.192,Re,10)}let v=f*.456;e.box(v,2.205,c+.134,.88,2.62,.283,wt);for(let g=0;g<2;g++)e.box(v,1.592+g*1.185,c+.303,.721,1.05,.094,$n),e.box(v,1.592+g*1.185,c+.354,.617,.94,.024,Un);e.ell(f*.156,2.03,c+.39,.059,.059,.065,Re);let m=f*2.21;e.tube(m,.645,-3.87,.244,1.39,.124,wt,8),t.tube(m,1.623,-3.87,.162,.535,.182,"#ffdb88",8),e.tube(m,1.98,-3.87,.276,.202,.052,wt,8),n.glows.push([m,1.59,-3.85,1.36])}e.box(0,4.923,-5.746,6.33,.349,1.174,Ot),e.tri([-3.14,5.06,-5.285],[3.14,5.06,-5.285],[0,6.77,-5.285],Un);for(let f of[-1,1])e.beam([0,6.77,-5.215],[f*3.29,5.03,-5.215],.185,.231,Ot),e.quad([0,6.8,-5.297],[f*3.27,5.042,-5.297],[f*3.27,5.042,-7.35],[0,6.8,-7.35],wt);Po(n.scene,"PorticoClock",0,5.74,-5.193,1.12,1.12,r?256:512,r?256:512,Lm,!0),_i(e,0,5.74,-5.192,.586,.046,Re);for(let f of[-1,1])jc(e,f*1.13,5.405,-5.26,.219);Po(n.scene,"StudyLintel",0,4.112,-6.006,2.04,.64,672,208,(f,v,m)=>{f.fillStyle="#173443",f.fillRect(0,0,v,m),f.strokeStyle="#d6b471",f.lineWidth=7,f.strokeRect(8,8,v-16,m-16),f.fillStyle="#f2d690",f.textAlign="center",f.textBaseline="middle",f.font="bold 102px KaiTi,Georgia,serif",f.fillText(Cs("\u661F\u7A79\u4E66\u658B","STARRY STUDY"),v*.5,m*.5+5,v*.83)}),e.box(0,4.112,-6.254,2.175,.742,.466,Re),e.tube(0,5.943,l,2.976,1.336,2.865,h,16);for(let f of[5.527,6.37,6.59])e.tube(0,f,l,3.095,.124,3.095,f===6.37?Re:$n,32);for(let f=0;f<16;f++){let v=(f+.5)*_e/16;t.box(Be(v)*2.878,5.951,l+We(v)*2.878,.65,.648,.094,i?"#ffc875":"#a3bab8",[0,v,0]),e.box(Be(v)*2.94,5.951,l+We(v)*2.94,.046,.662,.064,wt,[0,v,0])}let d=r?20:32,u=r?6:10;function p(f,v){let m=3.058*We(v*1.42);return[Be(f)*m,6.651+2.858*Be(v*1.42),l+We(f)*m]}for(let f=0;f<d;f++){let v=f*_e/d,m=(f+1)*_e/d,g=Ie("#235152","#508a76",.5+.27*Be(v*2)+a()*.23);for(let x=0;x<u;x++){let y=p(v,(x+1)/u),M=p(v,x/u);e.quad(M,y,p(m,(x+1)/u),p(m,x/u),en(g,.945+.091*a())),f%2||e.branch(M,y,.042,.038,x===0?Re:wt,5)}}e.tube(0,9.517,l,.604,.11,.619,Re,16),t.tube(0,9.819,l,.345,.53,.345,i?"#ffc35e":"#c1dfdc",12);for(let f=0;f<8;f++)e.tube(.36*We(f*Bt/4),9.82,l+.36*Be(f*Bt/4),.041,.58,.038,Un,5);if(e.tube(0,10.294,l,.563,.496,.086,wt,16),e.tube(0,10.865,l,.047,.869,.03,Re,6),_i(e,0,11.162,l,.425,.025,Re,24),jc(t,0,11.162,l,.576,Dn),n.glows.push([0,11.162,l,1.085]),i){let f=new Ui("#ffb66b",8.7,8,2);f.position.set(0,3.87,-3),n.scene.add(f)}}function Dm(n,e,t,i){let r=ht(83449);n.save(),n.scale(e/1600,t/1180);let s=n.createLinearGradient(0,0,0,1180);for(let[h,d]of(i?["#0c1738","#153465","#45578a","#6c8098","#1c3858"]:["#4077ad","#83b4d1","#f4cca1","#fff2b4","#6b9aa3"]).entries())s.addColorStop([0,.35,.64,.72,1][h],d);n.fillStyle=s,n.fillRect(0,0,1600,1180);for(let h=0;h<1150;h++){let d=r()*1600,u=488-d*.215+(r()+r()-1)*174,p=n.createRadialGradient(d,u,0,d,u,27+r()*76),f=i?"143,158,220":"255,244,222";p.addColorStop(0,"rgba("+f+","+(i?.046:.076)+")"),p.addColorStop(1,"rgba("+f+",0)"),n.fillStyle=p,n.fillRect(d-100,u-100,200,200)}if(i){for(let h=0;h<1250;h++){let d=1600*r(),u=825*r(),p=r();sn(n,d,u,.6+p**7*2.3,p<.4?"#d2dfef91":"#fff0c5",!0)}n.lineWidth=1.3;for(let h of[[[457,469],[562,411],[627,412],[694,364],[737,273],[849,275],[836,376],[694,364]],[[864,453],[935,503],[971,461],[1028,467],[1084,411]]]){Gt(n,h,"#9bd8ecb0");for(let[d,u]of h)sn(n,d,u,16,"#e3ffff2e",!0),sn(n,d,u,5,"#ffefc2",!0),Gt(n,[[d,u-14],[d,u+14]],"#fffce0"),Gt(n,[[d-10,u],[d+10,u]],"#fffce0")}}else{n.lineWidth=4;for(let h=0;h<8;h++){let d=420+r()*384,u=402+r()*106;Gt(n,[[d-16,u-9],[d-6,u-6],[d,u],[d+9,u-8],[d+24,u-10]],"#42435396")}}let a=1080,l=i?332:556,c=n.createRadialGradient(a,l,40,a,l,304);c.addColorStop(0,i?"#c0defd71":"#fff5ddec"),c.addColorStop(1,"#ffe7b700"),n.fillStyle=c,n.fillRect(0,0,1600,1110),sn(n,a,l,64,i?"#eff1fd":"#fff4c6",!0);let o=i?["#3b5080","#243f60","#182d49"]:["#cfa596","#898b8e","#546d70"];for(let h=0;h<3;h++){let d=[[0,938]];for(let u=0;u<=80;u++){let p=u*20,f=718+44*h+54*Be(p*.01+h)+39*Be(.004*p+h)+r()*21;d.push([p,f])}d.push([1600,958]),Gt(n,d,o[h],!0)}for(let h=0;h<29;h++){let d=h*60-15,u=752+r()*98,p=48+r()*43,f=h===6||h===19||h===23,v=i?"#223851":h%2?"#c2875d":"#dfb179",m=i?"#142635":h%2?"#604841":"#4c5960";n.fillStyle=v,n.fillRect(d,u,p,223),Gt(n,[[d-4,u],[d+p/2,u-(f?149:26)],[d+p+4,u]],f&&!i?$n:m,!0),f&&(n.fillStyle=m,n.fillRect(d+p/2-2,u-170,4,41),sn(n,d+p/2,u-153,6,"#f7d69c",!0));for(let g=0;g<3;g++)for(let x=0;x<3;x++)n.fillStyle=i&&r()>.42?"#ffc77d":m,n.fillRect(d+11+x*(p-18)/3,u+13+g*30,8,14)}n.fillStyle=i?"#21415d":"#638b94",n.fillRect(0,901,1600,279);for(let h=0;h<690;h++){let d=r()*1600,u=901+r()*279;n.fillStyle=Math.abs(d-1070)<90+r()*60?i?"#ffd28b6a":"#fff09e88":h%2?"#bfd4e62a":"#18344b37",n.fillRect(d,u,8+35*r(),1+r()*3)}for(let h of[-1,1])for(let d=0;d<13;d++){let u=800+h*(375+r()*484),p=1082+140*r(),f=r()*360+156;n.fillStyle=i?"#112639":"#314d42",n.fillRect(u-5,p-f,12,f+125);for(let v=0;v<6;v++){let m=30+v*12,g=p-f+v*.13*f;Gt(n,[[u,g-76],[u-m,g+62],[u+m*.96,g+52]],n.fillStyle,!0)}}n.restore()}function Um(n,e,t,i,r,s,a,l){n.box(e,t,i,r,s,a,l);for(let c of[-.39,-.295,.3,.39])n.box(e,t+c*s,i+a*.505,r*.96,.009,.009,Re);n.box(e,t+.059*s,i+a*.507,r*.78,s*.21,.009,wt),n.box(e,t+.079*s,i+a*.546,r*.56,.009,.005,Ot)}function Nm(n,e,t,i){let r=ht(17549),s=n.scene,a=-2.714,l=["#8d4540","#35585a","#67443a","#986441","#263c4c","#594244","#654128","#375044","#a2674e"];e.box(0,1.77,-2.96,7.64,3.64,.19,Un);for(let h of[-1,1]){e.box(3.798*h,1.77,.64,.19,3.67,7.62,Un);for(let d of[.23,.75,3.21,3.48])e.box(3.666*h,d,.248,.137,.097,6.2,yt);for(let d of[-1.62,.23,1.864,3.55])e.box(h*3.666,1.86,d,.182,3.52,.168,an);e.box(2.737*h,1.73,-2.644,1.82,3.47,.193,an);for(let d of[1.827,2.755,3.628])e.box(h*d,1.72,-2.448,.123,3.44,.557,yt),e.box(h*d,1.77,-2.161,.041,3.06,.043,Re);for(let d of[.29,.76,1.19,1.63,2.08,2.53,2.98,3.43])e.box(2.72*h,d,-2.4,1.94,.072,.541,yt),e.box(2.72*h,d+.009,-2.124,1.96,.019,.024,Qn);for(let d of[1.91,2.827])for(let u of[.33,.8,1.229,1.67,2.12,2.57,3.02]){let p=d;for(;p<d+.62;){let f=.061+r()*.061,v=.234+r()*.125,m=.189+r()*.096,g=l[Math.floor(r()*l.length)];i?e.box((p+f*.5)*h,u+v/2,-2.35,f,v,m,g):Um(e,(p+f*.5)*h,u+v/2,-2.35,f,v,m,g),p+=f+.011}}e.box(2.705*h,3.45,-2.4,2.016,.138,.807,an),e.box(2.705*h,3.378,-2.4,1.997,.069,.795,Re)}for(let h of[-3.51,-2.68,-1.82,-.93,0,.93,1.82,2.68,3.51])e.box(h,3.57,.26,.154,.128,6.49,yt);e.box(0,3.665,0,7.6,.142,7.68,wt);for(let h=-14;h<=14;h++)e.box(h*.277,-.05,.47,.269,.105,6.84,Ie(yt,Qn,.08+r()*.24));e.box(0,.008,0,3.77,.016,3.85,"#574330"),e.box(0,.018,0,3.73,.013,3.81,$n);for(let h of[-1,1]){for(let d of[0,.052,.164])e.box(h*(1.811-d),.026,0,.019,.006,3.71-2*d,Re),e.box(0,.026,h*(1.856-d),3.623-2*d,.006,.019,Re);for(let d=0;d<17;d++)e.box((d-8)*.2,.026,h*1.745,.049,.005,.049,Ot,[0,.78,0])}let c=1.746,o=1.583;Po(s,"StudyHarborWindow",0,1.982,a,3.236,2.8,i?800:1600,i?590:1180,(h,d,u)=>Dm(h,d,u,t));for(let h=0;h<36;h++){let d=f=>[We(f)*o,c+Be(f)*o,a+.031],u=d(Bt*h/36),p=d(Bt*(h+1)/36);e.quad(u,p,[p[0],3.441,p[2]],[u[0],3.441,u[2]],Un)}for(let h of[-1,1]){e.box(1.728*h,1.94,a+.026,.307,2.988,.215,Un),e.tube(o*h,1.105,a+.102,.069,1.31,.069,yt,12),e.box((o+.14)*h,1.105,a+.143,.016,1.293,.05,Re);for(let d=0;d<3;d++){let u=h*(.308+d*.54),p=c-.62+Math.sqrt(o*o-u*u);e.box(u,.62+p/2,a+.085,.043,p,.059,yt)}for(let d=0;d<5;d++){let u=h*(1.709+d*.038),p=.81+.097*We(d*1.28);e.tube(u,(3.39+p)/2,a+.16+.045*Be(d*1.22),.11,3.39-p,.184,d%2?"#1a4248":"#22555a",9),e.tube(u,1.17,a+.17,.135,.075,.135,Re,10)}}for(let[h,d,u]of[[0,.082,yt],[.119,.02,Re],[.181,.049,yt]])Dr(e,p=>[(o+h)*We(p),c+(o+h)*Be(p),a+.11],0,Bt,40,d,u);for(let h of[.63,1.51,2.404]){let d=h<=c?2*o:2*Math.sqrt(o*o-(h-c)**2);e.box(0,h,a+.075,d,.041,.07,yt)}e.box(0,.275,a+.026,3.701,.691,.251,an),e.box(0,.599,a+.17,3.697,.097,.409,yt),e.box(0,.547,a+.24,3.624,.031,.365,Re);for(let h=0;h<9;h++){let d=(h+.5)*Bt/9;jc(e,1.698*We(d),c+1.698*Be(d),a+.199,.068)}}function Fm(n,e){let t=ht(1932);n.save(),n.scale(e/900,e/900),n.translate(450,450);let i=n.createRadialGradient(-97,-131,45,0,0,475);i.addColorStop(0,"#255f6b"),i.addColorStop(.57,"#133c51"),i.addColorStop(.97,"#081f33"),n.fillStyle=i,n.fillRect(-450,-450,900,900);let r="#cfa665",s="#fde09e",a="#7aa3a2";for(let l=0;l<224;l++){let c=t()*_e,o=360*Math.sqrt(t());sn(n,o*We(c),o*Be(c),.8+t()**5*2.7,"#fff5c8",!0)}for(let l=0;l<360;l++){let c=_e*l/360;n.lineWidth=l%10===0?4:l%5===0?2:1.4,Gt(n,[l%10===0?401:l%5===0?415:426,440].map(o=>[o*We(c),o*Be(c)]),l%10?r:s)}n.textAlign="center",n.textBaseline="middle",n.font="bold 24px Georgia,serif",n.fillStyle=s;for(let l=0;l<24;l++){let c=l*Bt/12;n.save(),n.rotate(c),n.fillText(String((l+23)%24+1),0,-389),n.restore()}for(let l of[32,95,166,234,294,353,362,405,441])n.lineWidth=l>300?3:1.7,sn(n,0,0,l,l>300?s:r);n.lineWidth=2;for(let l=0;l<18;l++){let c=l*_e/36;Gt(n,[[-352*We(c),-352*Be(c)],[352*We(c),352*Be(c)]],a)}for(let l=0;l<10;l++)n.beginPath(),n.ellipse(0,79+l*5,332-l*19,238-l*17,0,0,_e),n.strokeStyle="#d2b7809f",n.stroke();for(let l of[[[-263,-70],[-225,45],[-170,80],[-101,61]],[[91,186],[167,104],[189,37],[251,3]],[[41,-263],[129,-210],[174,-120]]]){Gt(n,l,s);for(let[c,o]of l)sn(n,c,o,5,s,!0)}n.restore()}function Om(n,e,t){n.save(),n.scale(e/960,t/480),n.fillStyle="#275568",n.fillRect(0,0,960,480);for(let i of[[[71,136],[117,61],[231,44],[321,81],[267,159],[261,223],[324,257],[180,233],[158,171]],[[253,252],[340,269],[381,301],[344,363],[298,425],[271,344],[242,314]],[[347,27],[419,39],[372,113],[345,90]],[[428,114],[509,65],[679,48],[819,69],[890,121],[792,148],[732,219],[694,170],[645,246],[577,172],[546,136],[486,157]],[[430,179],[493,151],[584,232],[550,319],[509,358],[486,280],[409,231]],[[734,319],[798,286],[830,333],[772,372],[722,359]]])Gt(n,i,"#bc9962",!0);n.lineWidth=1.3;for(let i=0;i<24;i++)Gt(n,[[i*40,0],[i*40,480]],"#edd59177");for(let i=0;i<12;i++)Gt(n,[[0,i*40],[960,i*40]],"#edd59177");n.restore()}var Bm=[-.702,1.003,-.042];function km(n,e,t){let[i,r,s]=Bm;e.tube(i,.569,s,.219,.061,.207,an,24),e.tube(i,.604,s,.176,.019,.168,Re,24),e.tube(i,.642,s,.086,.071,.054,Qn,14),e.tube(i,r,s-.02,.301,.045,.301,Qn,56,[Dd,0,0]),_i(e,i,r,s+.009,.298,.019,Re,52),_i(e,i,r,s+.018,.279,.004,Dn,48),_i(e,i,r+.347,s,.041,.012,Re,16);for(let o of[-1,1])e.branch([i+o*.125,.603,s],[i+o*.228,r-.19,s],.019,.009,Re),e.branch([i,r-.28,s],[i+o*.08,.629,s],.021,.021,Qn),e.ell(i+o*.23,r-.192,s+.02,.017,.017,.008,Dn);Po(n.scene,"AstrolabeTympan",i,r,s+.013,.575,.575,t?450:900,t?450:900,Fm,!0);let a=new mt(8151);_i(a,0,0,0,.223,.006,Re,40),_i(a,.031,-.036,.001,.17,.005,Re,32);for(let o=0;o<12;o++){let h=o*Bt/6,d=h+.31,u=[.219*We(h),.219*Be(h),.005],p=[.154*We(d),.154*Be(d),.005];a.branch(u,p,.0038,.0027,Dn,5),a.ell(...p,.007,.007,.004,"#ffde76"),o%3===0&&a.branch(p,[0,0,.006],.004,.0046,Re,5)}let l=.72;a.beam([-.237*We(l),-.237*Be(l),.012],[.235*We(l),.235*Be(l),.012],.014,.011,Re),a.tri([.259*We(l),.259*Be(l),.019],[.17,.127,.018],[.143,.157,.018],Dn),a.tube(0,0,.022,.028,.027,.024,Dn,14,[Dd,0,0]),a.ell(0,0,.037,.015,.015,.012,"#1a6c70");let c=a.mesh(n.scene,new qn({vertexColors:!0,side:tt,roughness:.39,metalness:.19}),!1,!1);c.name="AstrolabeRete",c.position.set(i,r,s+.025),n.object=c,n.objectBase=c.position.clone(),n.anchors.object=[i,r,s,.314]}function zm(n,e,t){for(let d of[-1,1])for(let u of[-1,1])e.tube(-1.736+.354*d,.399,-1.274+.227*u,.049,.8,.036,an,8),e.tube(-1.736+.354*d,.698,-1.274+.227*u,.052,.051,.052,Re,8);e.box(-1.736,.755,-1.274,.872,.166,.625,yt),e.box(-1.736,.842,-1.274,.898,.037,.658,Re),e.tube(-1.736,.876,-1.274,.248,.055,.232,an,20),e.tube(-1.736,.934,-1.274,.137,.059,.088,Re,14),_i(e,-1.736,1.33,-1.274,.389,.016,Re,44);let l=.406;e.branch([-1.736-.426*Be(l),1.33-.426*We(l),-1.274],[-1.736+.426*Be(l),1.33+.426*We(l),-1.274],.018,.018,Re),e.ell(-1.736+.426*Be(l),1.33+.426*We(l),-1.274,.024,.024,.024,Dn),Dr(e,d=>[-1.736+.426*We(d),1.33-.095*Be(d),-1.274+.378*Be(d)],0,_e,40,.011,Re);let c=document.createElement("canvas");c.width=t?480:960,c.height=t?240:480,Om(c.getContext("2d"),c.width,c.height);let o=new Nt(c);o.colorSpace=et;let h=new Je(new fi(.339,t?16:32,t?12:20),new kt({map:o}));h.name="TerrestrialGlobe",h.position.set(-1.736,1.33,-1.274),h.rotation.set(.066,3.72,-l,"ZXY"),n.scene.add(h)}function Gm(n,e){let t="#8bb9ad";e.tube(.683,.584,.174,.108,.093,.151,t,24),e.tube(.683,.658,.174,.151,.062,.149,t,24),e.tube(.683,.728,.174,.149,.088,.071,t,24),e.tube(.683,.772,.174,.087,.014,.075,Re,24),e.tube(.683,.791,.174,.077,.026,.028,t,24),e.ell(.683,.816,.174,.026,.023,.026,Re),Dr(e,c=>[.683+.127+.087*We(c),.657+.079*Be(c),.174],-1.74,1.74,19,.016,t);let s=[[.683-.1,.648,.174],[.683-.18,.671,.174],[.683-.227,.752,.174],[.683-.269,.77,.174]];for(let c=0;c<3;c++)e.branch(s[c],s[c+1],.043-.009*c,.041-.01*c,t,9);for(let c=0;c<10;c++){let o=c*_e/10;e.ell(.683+.151*Be(o),.651,.174+.151*We(o),.005,.024,.005,Re)}let a=.465,l=.429;e.tube(a,.549,l,.108,.018,.14,t,28),e.tube(a,.572,l,.042,.039,.058,Re,18),e.tube(a,.617,l,.057,.082,.092,t,28),e.tube(a,.662,l,.093,.009,.093,Dn,28),e.tube(a,.668,l,.086,.005,.086,"#98532a",30),Dr(e,c=>[a+.078+.042*We(c),.621+.032*Be(c),l],-2.05,1.86,13,.008,t),n.anchors.tea=[.565,.686,.301,.253]}function Vm(n,e,t,i){e.tube(.872,.571,-.159,.147,.069,.117,an,21),e.tube(.872,.611,-.159,.12,.025,.096,Re,22),e.tube(.872,.883,-.159,.025,.536,.021,Qn,12),e.tube(.872,1.091,-.159,.093,.066,.041,Re,17),t.tube(.872,1.158,-.159,.174,.194,.12,i?"#ffda8e":"#ffe5b8",24);for(let[l,c]of[[1.06,.177],[1.254,.127]])e.tube(.872,l,-.159,c,.017,c,Qn,26);for(let l=0;l<12;l++){let c=_e*l/12;e.branch([.872+.174*We(c),1.06,-.159+.174*Be(c)],[.872+.12*We(c),1.254,-.159+.12*Be(c)],.005,.004,Re,5)}e.tube(.872,1.283,-.159,.093,.05,.03,$n,12),e.ell(.872,1.326,-.159,.024,.027,.024,Re),n.glows.push([.872,1.143,-.159,.677]),n.glows.push([.872,1.108,-.159+.021,1.05]);let a=new Ui("#ffc474",i?1.17:.59,2.05,2);a.position.set(.872-.057,1.001,-.159+.117),n.scene.add(a)}function Hm(n,e,t,i){e.box(-.788,.569,.441,.472,.057,.299,"#234846",[0,.06,0]),e.box(-.788,.59,.441,.461,.023,.282,"#e2c391",[0,.06,0]),e.box(-.788,.607,.441,.477,.012,.306,$n,[0,.06,0]);for(let h of[-1,1])e.box(-.788+h*.118,.573,.441+.153,.013,.059,.014,Re);e.box(-.788,.633,.441,.386,.025,.219,"#dabb89",[0,-.116,0]),e.box(-.788,.652,.441,.389,.014,.222,"#f3dfba",[0,-.116,0]),e.tri([-.788-.171,.669,.441-.116],[-.788+.196,.669,.441-.067],[-.788-.016,.668,.441+.052],"#e2c59e"),e.tube(-.788,.675,.441+.025,.037,.014,.038,"#932922",16),e.tube(-.788,.683,.441+.025,.026,.005,.028,"#b34227",14),n.anchors.sage=[-.788,.669,.441,.183];let a=.239,l=-.09;e.tube(a,.566,l,.072,.045,.062,Qn,8),e.tube(a,.603,l,.057,.042,.042,"#243344",8),e.tube(a,.635,l,.038,.018,.037,Qn,12),e.branch([a,.635,l],[a+.102,.944,l-.123],.008,.004,Dn,6);let c=h=>[a+.071+h*.157+.063*h*h,.849+h*.349,l-.084-h*.126],o=(h,d,u)=>{let[p,f,v]=c(h),m=Be(h*Bt)**.76*(d>0?.049:.066)*(u?.69:1);return[p+d*m,f+(.91-d*.48)*m,v-.004]};for(let h=0;h<20;h++){let d=h/20,u=(h+1)/20;e.branch(c(d),c(u),.004-.002*d,.004-.002*u,"#b3884f",5);for(let p of[-1,1]){let f=p>0?"#edd7ab":"#fff1cf";e.quad(c(d),c(u),o(u,p,!1),o(d,p,h%7===0),en(f,h%4?.94:1.08))}}Co(n,e,4,t,i)}function Wm(n,e,t,i){for(let l of[-1,1])for(let c of[-1,1]){let o=l*1.001,h=.172+c*.417;e.tube(o,.276,h,.048,.51,.058,yt,10),e.tube(o,.231,h,.057,.14,.065,an,8);for(let d of[.075,.163,.317,.402])e.tube(o,d,h,.067,.021,.067,Re,10);e.ell(o,.107,h,.077,.034,.077,yt)}e.box(0,.418,.187,2.118,.135,1.033,an);for(let l of[-.693,0,.693])e.box(l,.414,.703,.654,.112,.032,yt),e.ell(l,.414,.735,.026,.026,.023,Re);e.box(0,.494,.179,2.302,.081,1.147,yt),e.box(0,.48,.756,2.241,.009,.008,Re),e.box(0,.536,.18,2.206,.003,1.062,$n);for(let l of[-1,1])e.box(l*1.086,.538,.18,.009,.002,1.028,Re),e.box(0,.538,.18+l*.516,2.18,.002,.009,Re);for(let l=0;l<4;l++){let c=-.103+.006*l;e.box(c,.543+.009*l,-.12,.389,.008,.211,l%2?"#f4dfae":"#cbac7b",[0,.04+.012*l,0])}e.box(-.091,.576,-.118,.036,.006,.215,wt,[0,.07,0]),e.box(-.091,.576,-.118,.389,.006,.015,wt,[0,.07,0]),e.tube(-.091,.584,-.118,.024,.011,.023,"#9a3927",17);let r=1.867,s=-1.458;e.box(r,.422,s,1.038,.762,.567,an),e.box(r,.836,s,1.109,.063,.628,yt),e.box(r,.794,s,1.05,.013,.606,Re);for(let l=0;l<3;l++){e.box(r,.177+.241*l,s+.286,.926,.192,.041,yt);for(let c of[-1,1])e.ell(r+.292*c,.177+.241*l,s+.322,.034,.034,.028,Re)}for(let l=0;l<3;l++){let c=r-.215,o=.909+l*.085,h=[wt,"#89332b",$n][l],d=.458-.03*l;e.box(c,o,s,d,.068,.349,Ot);for(let u of[-1,1])e.box(c,o+.037*u,s,d+.017,.012,.361,h);e.box(c,o,s+.175,d,.069,.012,h);for(let u of[-1,1])e.box(c+.407*d*u,o,s+.183,.012,.072,.008,Re)}let a=r+.216;e.tube(a,.887,s,.097,.039,.116,Re,15),e.tube(a,.988,s,.106,.166,.136,"#427975",16),e.tube(a,1.099,s,.138,.06,.059,"#427975",16),e.tube(a,1.187,s,.054,.12,.053,"#427975",13),e.tube(a,1.252,s,.066,.015,.067,Re,14);for(let l of[-1,1]){let c=[a,1.219,s],o=[a+l*.189,l===1?1.81:1.679,s+.06];e.branch(c,o,.012,.004,an,6);for(let h=1;h<=5;h++){let d=h/5,u=(h%2?1:-1)*l,p=a+l*.189*d,f=c[1]+(o[1]-c[1])*d,v=s+.06*d,m=h%2?"#d4a455":"#d4992c",g=[p+.045*u,f+.034,v];e.branch([p,f,v],g,.005,.003,yt,5);for(let x=0;x<5;x++){let y=M=>[g[0]+u*.129*We(.042+M*.23),g[1]+.116*Be(.042+M*.23),v+M*.011];e.tri(g,y(x),y(x+1),en(m,.72+.085*x))}}}Hm(n,e,t,i)}function Fd(n,e,t){let i=n.scene,r=new mt(517),s=new mt(784);i.background=new Ce(e?"#12253e":"#896448");let a=new $t(e?"#ffd695":"#ffe3b9",e?1.52:2.025);a.position.set(-1.46,2.84,1.25),a.target.position.set(0,.63,0),a.castShadow=!t,a.shadow.mapSize.set(1024,1024),a.shadow.bias=-37e-5,a.shadow.normalBias=.009,Object.assign(a.shadow.camera,{left:-2.84,right:2.84,bottom:-2.12,top:2.74,near:.6,far:8}),a.shadow.camera.updateProjectionMatrix();let l=new $t(e?"#8bbcf2":"#ffe2b2",e?1.49:2.14);if(l.position.set(.8,3.2,-3.5),i.add(a,a.target,l,new Yn(e?"#bbc8e3":"#fff4dc",e?"#b88666":"#e6bf89",e?.94:1.12)),e){let o=new Ui("#ffc47e",.75,2.67,2);o.position.set(-1.5,1.367,.827),i.add(o)}Nm(n,r,e,t),zm(n,r,t),Wm(n,r,e,t),Gm(n,r),Vm(n,r,s,e),km(n,r,t);let c=r.mesh(i,new kt({side:tt,vertexColors:!0}),!0,!0);c.name="StarryStudy",s.mesh(i,new st({vertexColors:!0,toneMapped:!1}),!1,!1)}var Rt=Math.PI,Vt=(n,e)=>.025+.08*Math.sin(n*.48+e*.18)+.06*Math.sin(e*.55)-1.24*(1-gi(2.12,3.37,Math.abs(e-4.4-.5*Math.sin(n*.47))))+.44*gi(7,17,Math.abs(n))+.48*gi(11,22,-e),Xi=n=>Math.sin((n+6)*.295)*.61,Is="#563f35",Od="#909480",jm={vertexShader:"varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec3 v;uniform vec3 top,rim,disk;uniform float night;void main(){vec3 d=normalize(v);vec3 sl=normalize(vec3(.245,.297,-1.));float dist=length(sl-d);vec3 col=mix(rim,top,smoothstep(-.05,.58,d.y));float q=sin(d.x*16.+d.z*5.)*.011+sin(d.x*26.)*.014;col=mix(col,rim,.3*(1.-smoothstep(.002,.026,abs(d.y-.24+q))));col+=disk*((1.-smoothstep(.047,.049,dist))*.99+.5*exp(-12.*dist)+.16*exp(-4.*dist));if(night>.5){vec2 st=d.xz/(.055+abs(d.y))*106.;vec2 u=floor(st);float n=fract(sin(dot(u,vec2(13.21,67.143)))*54531.);col+=vec3(.8,.92,1.)*step(.966,n)*smoothstep(.1,.5,d.y)*(1.-smoothstep(.0,.15,length(fract(st)-.5)));}gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`};function Bd(n,e,t,i,r){let{scene:s}=n,a=n.trail=[],l=25231+e*19,c=ht(l),o=new mt(l),h=new mt(382),d=new mt(99),u=new mt(34),p=e<2,f=e===1,v=e===2,m=e===3,g=i?e===4?"#0a1736":"#152845":["#74a5ac","#6c9fbc","#8cb2b7","#778eaf","#426997"][e],x=i?e===4?"#334865":"#40506c":["#ffe0b2","#ffeecc","#f6d7b0","#eec7b6","#f2d6b9"][e],y=new Je(new fi(178,48,32),new Tt({...jm,depthWrite:!1,side:zt,uniforms:{top:{value:new Ce(g)},rim:{value:new Ce(x)},disk:{value:new Ce(i?"#d3e8ff":"#ffdfaa")},night:{value:Number(i)}}}));y.renderOrder=-5,s.add(y),s.background=new Ce(x),s.fog=new ts(x,i?.02:.0165);let M=new $t(i?"#a4c7ff":"#ffe0a3",i?1.18:2.32);M.position.set(13,18,6),M.target.position.set(0,0,-4),M.castShadow=!r,M.shadow.mapSize.set(1536,1536),Object.assign(M.shadow.camera,{left:-23,right:23,bottom:-21,top:21,near:.4,far:72}),M.shadow.normalBias=.032,M.shadow.bias=-38e-5,M.shadow.camera.updateProjectionMatrix(),s.add(M,M.target,new Yn(i?"#8aafff":"#fdf6e4",i?"#514b72":"#9ea594",i?1.05:1.62));let A=new $t(i?"#ae98d1":"#ffbf69",i?.47:.85);A.position.set(-6,8,-13),s.add(A);let S=n.glows=[];function R(T,_,b,C=1){S.push([T,_,b,C])}function L(T,_,b,C=1,E=!1){let z=E?"#ad4424":"#6a6251";E||(o.tube(T,_+.38*C,b,.102*C,.83*C,.09*C,z,6),o.tube(T,_+.12*C,b,.31*C,.24*C,.27*C,Od,6)),o.tube(T,_+.8*C,b,.25*C,.08*C,.26*C,z,8),h.tube(T,_+1.04*C,b,.16*C,.4*C,.16*C,i?"#ffd989":"#ffdd84",10),o.tube(T,_+1.35*C,b,.4*C,.22*C,.08*C,"#30434a",6),o.ell(T,_+1.51*C,b,.073*C,.11*C,.073*C,"#c19a4d");for(let F=0;F<4;F++)o.tube(T+Math.cos(F*Rt/2)*.163*C,_+1.03*C,b+Math.sin(F*Rt/2)*.163*C,.018*C,.51*C,.016*C,z,4);R(T,_+1.06*C,b,1.95*C)}let I=["#33706c","#567a72","#6d8e89","#69828d","#53777b"];for(let T=0;T<3;T++){let _=[];for(let b=0;b<=86;b++){let C=b/86*4.4-2.2,E=43+T*20+Math.sin(b*.34)*2.1,z=Math.sin(b*.245+T*1.24)*6+Math.sin(b*.82+T*6.6)*2+c()*2.7,F=(T*5+7+z+6*Math.abs(Math.sin(C*1.5)))*(m?.46:1),k=(re,Q,he)=>[Math.sin(re)*Q,he,-Math.cos(re)*Q],j=[k(C,E-10,-3),k(C+.01,E,F*.67),k(C,c()*3+E+1,F)];if(b){let re=Ie(I[e],"#a1adb3",T*.18+c()*.14);for(let Q=0;Q<2;Q++)u.quad(_[Q],j[Q],j[Q+1],_[Q+1],en(re,.76+c()*.34))}_=j}}u.mesh(s,new st({vertexColors:!0,side:tt}),!1,!1);let H=f?"#819451":m?"#7e986a":"#829052";for(let T=-36;T<36;T++)for(let _=-38;_<32;_++){let b=T*.8,C=_*.8,E=(F,k)=>[F,Vt(F,k),k],z=Vt(b,C)<-.38?"#536b63":Ie(H,"#315943",c()*.53+gi(6,18,Math.abs(b))*.36);m&&b>10||o.quad(E(b,C),E(b,C+.8),E(b+.8,C+.8),E(b+.8,C),z)}let J=n.water=new Je(new ut(175,142),new Tt({uniforms:{time:{value:0},low:{value:new Ce(i?"#25455e":"#327479")},high:{value:new Ce(i?"#7295ad":"#93c6be")},mist:{value:new Ce(x)}},vertexShader:"varying vec3 w;void main(){vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}",fragmentShader:`varying vec3 w;uniform vec3 low,high,mist;uniform float time;void main(){float a=sin(w.z*13.+w.x*2.+sin(w.x*3.+time*.7)+time*.9);float m=sin(w.x*2.5+w.z*6.-time)+sin(w.z*32.+sin(w.x*1.8+time)*3.-time*1.3);float f=pow(1.-max(0.,normalize(cameraPosition-w).y),3.);vec3 c=mix(low,high,.25+.08*a+.054*m+.43*f);c+=smoothstep(2.28,2.87,m+a)*vec3(.52,.45,.28);c=mix(c,mist,smoothstep(18.,79.,distance(w,cameraPosition))*.94);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));J.rotation.x=-Rt/2,J.position.y=-.46,s.add(J);function G(T,_,b,C,E=1){o.ell(T,_-C*.12,b,C,C*E*.75,C*(.68+.34*c()),Ie("#677772","#beb99d",c()*.57),[.23,c()*_e,.16]),o.ell(T,_+C*E*.36,b,.74*C,.25*C,.64*C,Ie("#34583e","#899755",c()),[.22,c()*3,0])}for(let T=0;T<105;T++){let _=(c()-.5)*39,b=4.4+(T%2?-1:1)*(2.13+c()*1.24)+.5*Math.sin(_*.47);Math.abs(_-Xi(b))<2.1||m&&_>10||G(_,Vt(_,b)-.1,b,.35+c()*.85)}for(let T=0;T<35;T++){let _=19-T*.73,b=Xi(_);if(!(_>1.05&&_<7.65))for(let C=0;C<2;C++)o.box(b+(C?.67:-.67),Vt(b,_)-.012,_,1.28+c()*.1,.17,.68+c()*.05,Ie("#9d9c82","#e5cfaa",c()),[.012,c()*.034,.005])}let te=T=>.235+.49*(1-((T-4.4)/3.6)**2),O=1.55;for(let T=0;T<=21;T++){let _=.86+T*.332,b=Xi(_),C=te(_),E=p?"#9a3f26":"#755344";o.box(b,C,_,3.44,.2,.32,Ie("#9f7253","#e2b684",c()*.5),[(_-4.4)*.074,0,0]);for(let z of[-1,1])if(T%3===0&&(o.box(b+O*z,C+.34,_,.128,.96,.128,E),o.tube(b+O*z,C+.87,_,.13,.13,.045,"#d39847",7)),T)for(let F of[.69,.3,-.18])o.beam([b+O*z,C+F,_],[Xi(_-.332)+O*z,te(_-.332)+F,_-.332],.125,F<0?.27:.1,E)}for(let T of[-4.7,-.55,8.55,13.25,17.6])for(let _ of[-1,1]){let b=Xi(T)+_*(T<0?2.45:2.2);L(b,Vt(b,T),T,T<0?1.4:1.11)}function U(T,_,b){d.ell(T,Vt(T,_)+.06,_,b,.048,b*.83,"#15211e")}function B(T,_,b,C,E,z=Vt(T,_)){let F=c()*_e,k=Math.cos(F)*b*.086,j=Math.sin(F)*b*.086,re=[T+k,z+b*.86,_+j],Q=Ie("#402c25","#6c5343",c());if(o.branch([T,z-.18,_],re,b*.04,b*.008,Q,7),U(T,_,.21*b),C===0){let me=E||Ie("#1c4543","#466745",c());for(let ge=0;ge<5;ge++){let xe=ge/5;o.tube(T+k*(xe*.65+.38),z+b*(.39+xe*.64),_+j*(xe*.65+.38),b*(.235-xe*.155),b*(.36-xe*.14),.001,en(me,.82+.37*xe),7,[.025,F+.15*ge,-.012])}return}let he=E||Ie("#a64929","#edaa35",c()*.94);for(let me=0;me<(r?5:7);me++){let ge=F+me*2.4,xe=b*(me===6?.055:.14+c()*.19),Ae=me/7,we=[T+k*.45,z+b*(.31+.32*Ae),_+j*.45],fe=[T+k+Math.cos(ge)*xe,z+b*(.59+.36*Ae),_+j+Math.sin(ge)*xe],be=[xt(we[0],fe[0],.61),xt(we[1],fe[1],.38),xt(we[2],fe[2],.61)];o.branch(we,be,b*.018,b*.013,Q,5),o.branch(be,fe,b*.013,b*.005,Q,5);for(let Ee=0;Ee<(r?2:4);Ee++){let Qe=Ee*2.4+ge,ye=(Ee===0?.19:.112)*b;o.ell(fe[0]+Math.cos(Qe)*Ee*b*.046,fe[1]+c()*.06*b,fe[2]+Math.sin(Qe)*Ee*b*.041,ye,ye*(C===2?.45:.68),ye,en(he,.65+.42*Ae+c()*.42),[.14,Qe,.09],0,Ee===0)}}}for(let T=0;T<(r?88:164);T++){let _=(c()-.5)*58,b=-28+c()*43;Math.abs(_)<13&&b>-16.3||Math.abs(b-4.4)<2.92||m&&_>8||!e&&Math.abs(_)<15&&b>-23||B(_,b,4+c()*8.8,0)}for(let T of[-1,1]){for(let[_,b]of[-4.4,.35,8.4,11.8,15.35,19.2].entries()){let C=T*((e===0?T>0?[11.4,11.48,8.01,7.32,7.35,7.91]:[14.42,14.54,8.01,7.32,7.35,7.91]:f&&T<0?[10.67,9.46,6.92,5.73,5.69,5.54]:[8.1,6.06,5.9,5.42,5.68,5.5])[_]+c()*1.2),E=e===0?T<0?"#f4ab31":"#ce5427":e===1?T<0?"#dda9ab":"#8fa63e":e===2?"#cc912d":"#bf8c37",z=_%3===0||_===1&&T<0,F=5.2+c()*3+(_>2?e===0?1:2.8:0),k=(5-_)*2+(T<0?0:1),j=t[k],re=z?E:Ie("#18534b","#598046",c()),Q=[["#255449",0],["#568238",1],["#e9ab38",1],["#fc9aa3",1]][j];if(B(C,b,F,Q?Q[1]:z?1:2,Q?Q[0]:re),a[k]={x:C,y:Vt(C,b)+F*.57,z:b,index:k},Q){let he=C-T*.5,me=Vt(C,b)+1.54;o.box(he,me,b+.27,.49,.66,.09,"#795037",[0,-T*.45,.04]),h.box(he,me,b+.34,.41,.55,.05,"#ffe5a9",[0,-T*.45,.04]),o.ell(he,me,b+.41,.121,.168,.04,Q[0],[0,-T*.45,-.49])}}for(let _=0;_<22;_++){let b=T*(9+c()*5),C=c()*26-12;if(!(Math.abs(C-4.4)<3||m&&T>0||!e&&b<0&&C>-8.9&&C<10))if(f){let E=Vt(b,C),z=4+c()*7;o.branch([b,E,C],[b+.6*T,E+z,C],.092,.042,"#6f9246");for(let F=1;F<8;F++)o.ell(b+.5*T+Math.sin(F),E+z*(.49+F*.068),C,.84,.21,.39,Ie("#3c6844","#9dab3b",c()),[.11,F,-T*.26])}else B(b,C,4+c()*6,0)}}for(let T=0;T<(r?640:2330);T++){let _=c()*29-14.5,b=c()*31-10.7,C=Vt(_,b);if(e===4&&b<-2.15&&Math.abs(_)<7.45||Math.abs(_-Xi(b))<1.53||C<-.25||b<-5.2&&Math.abs(_)<7.8||m&&_>9.5||!e&&_>-14&&_<10&&b<1.5||f&&_<0&&_>-9&&b<.28)continue;let E=Ie("#34583f","#babe5f",c()),z=.1+c()*.41;for(let F=0;F<4;F++)o.tri([_-.05,C-.06,b],[_+.045,C-.06,b-.03],[_+Math.cos(1.61*F)*z*.75,C+c()*.21+z,b+Math.sin(1.61*F)*z*.74],E);T%7===0&&o.ell(_,C+z,b,.085,.064,.081,T%3?"#ffda7c":"#fff1cf"),T%18===0&&o.ell(_,C+.01,b,.55,.29,.43,Ie("#286050","#92a045",c())),T%27===0&&G(_,C,b,.3+c()*.55)}for(let T=0;T<(r?56:175);T++){let _=c()*20-5,b=Xi(_)+(c()-.5)*5.5;_>1&&_<7.72||o.ell(b,Vt(b,_)+.11,_,.092,.012,.046,T%3?"#e9a23b":"#c46027",[0,T,0])}let Y=f?"#644038":"#923a24",K="#233941",ne="#d59843",oe="#eddeb8",ce=-9.65;function q(T,_,b,C=1){o.tube(T,_+.14*C,b,.31*C,.28*C,.265*C,Od,8),o.tube(T,_+.29*C,b,.265*C,.075*C,.27*C,oe,8)}function W(T,_,b,C,E,z,F="#2b4945"){let k=document.createElement("canvas");k.width=720,k.height=214;let j=k.getContext("2d");j.fillStyle=F,j.fillRect(0,0,720,214),j.strokeStyle="#d5aa63",j.lineWidth=6,j.strokeRect(9,9,702,196),j.lineWidth=2,j.strokeRect(19,19,682,176),j.font="bold 128px KaiTi,STKaiti,SimSun,serif",j.fillStyle="#ffdc8f",j.textBaseline="middle",j.textAlign="center",[...C].forEach((he,me)=>j.fillText(he,360+(me-(C.length-1)/2)*146,113));let re=new Nt(k);re.colorSpace=et;let Q=new Je(new ut(E,z),new st({map:re}));Q.position.set(T,_,b),s.add(Q)}function Z(T,_,b,C){for(let E=0;E<5;E++){let z=(E+1)*T/5;o.box(_,z-.12,b-E*.42,C-E*.076,.25,.58,Ie("#85877e","#c2b999",c()*.9)),o.box(_,z-.052,b-E*.42+.265,C-E*.076,.09,.07,"#dfcba2")}}function $(T,_,b,C,E,z,F=K){let k=C-E*.83;for(let j=0;j<4;j++){let Q=function(xe,Ae){let we=xt(C,k,Ae),fe=E*(1-Ae),be=j<2?xe:1,Ee=j<2?xe*we:re*we,Qe=j<2?re*fe:xe*fe,ye=Math.pow(Math.abs(be),4)*(j<2?1:Math.pow(Math.abs(xe),4))*z*.23*(1-Ae)+z*.085*Math.pow(Math.abs(be),5);return[T+Ee,_+z*(.3*Ae+.7*Ae*Ae)+ye,b+Qe]},re=j%2===0?1:-1,he=C<4,me=he?r?8:14:r?j<2?22:14:j<2?48:28,ge=he?3:r?4:6;for(let xe=0;xe<me;xe++){let Ae=2*xe/me-1,we=2*(xe+1)/me-1;for(let Ee=0;Ee<ge;Ee++){let Qe=Q(Ae,Ee/ge),ye=Q(we,Ee/ge),je=Q(we,(Ee+1)/ge),ze=Q(Ae,(Ee+1)/ge);o.quad(Qe,ye,je,ze,en(F,1.13+xe%2*.12+c()*.09)),xe%2===0&&(!he||!r)&&o.branch(Qe,ze,.047,.046,"#4d6161",5)}let fe=Q(Ae,0),be=Q(we,0);o.beam(fe,be,.126,.164,K),o.ell(fe[0],fe[1]-.012,fe[2],.061,.062,.073,f?"#8b958c":ne)}}o.box(T,_-.09,b,C*1.74,.21,E*1.74,Y),o.box(T,_-.216,b,C*1.58,.081,E*1.62,ne);for(let j of[-1,1]){o.branch([T,_+z+.073,b],[T+k*j,_+z*1.1,b],.126,.123,F,8),o.branch([T+k*j,_+z*1.09,b],[T+k*1.025*j,_+z*1.23,b],.146,.067,F,6);for(let re of[-1,1]){let Q=[T+j*C,_+z*.322,b+re*E];o.branch(Q,[T+j*C*1.043,_+z*.53,b+re*E*1.04],.119,.036,"#344b51",7),o.branch([T+j*k,_+z*1.1,b],[T+j*(C*.55+k*.45),_+z*.449,b+E*.55*re],.103,.086,"#344b51",7),o.branch([T+j*(C*.55+k*.45),_+z*.449,b+E*.55*re],Q,.085,.095,"#344b51",7),f||(o.tube(Q[0],Q[1]-.2,Q[2],.011,.46,.011,Is,4),o.tube(Q[0],Q[1]-.47,Q[2],.107,.15,.052,ne,7),h.ell(Q[0],Q[1]-.61,Q[2],.035,.094,.035,"#ff9f3d"))}}}function ae(T,_,b,C,E,z=6){h.box(T,_,b,C,E,.085,i?"#f6b554":f?"#ffe2a1":"#f3b65f");for(let F=0;F<=z;F++)o.box(T+C*(F/z-.5),_,b+.06,.047,E,.065,Y);for(let F of[-.5,-.37,-.225,.22,.37,.5])o.box(T,_+E*F,b+.061,C,.06,.07,Y)}function pe(T,_){let b=_+3.12,C=.96,E=f?"#ecddbf":"#c8703b";o.box(T,.4,_,13,.88,8.35,"#746e60"),o.box(T,.89,_,13.12,.22,8.56,"#ccbf9d"),o.box(T,2.56,_,10.7,3.2,5.09,E);for(let F of[-4.9,-2.18,2.18,4.9]){let k=T+F;for(let j of[-3.16,3.16]){o.tube(k,2.78,_+j,.21,3.56,.17,Y,10),q(k,C,_+j,.96);for(let re of[1.39,3.88,4.16])o.tube(k,re,_+j,.212,.083,.212,ne,9);for(let re=0;re<3;re++){o.box(k,3.92+re*.175,_+j,.55+re*.42,.17,.61+re*.3,re===1?K:Y);for(let Q of[-1,1])o.beam([k,3.63,_+j],[k+.85*Q,4.24,_+j],.135,.18,Y)}}}let z=_+2.58;o.box(T,2.18,z,2.93,2.58,.13,"#46231c");for(let F of[-4.44,-2.69,2.69,4.44])ae(T+F,2.58,z+.04,1.52,2.1);for(let F of[-1,1]){o.box(T+F*.69,2.25,z+.14,1.3,2.47,.19,Y),ae(T+F*.69,2.64,z+.3,1.15,1.5,5),o.ell(T+F*.19,1.92,z+.41,.073,.073,.061,ne),L(T+F*3.48,2.08,b+1,1.24,!0),o.tube(T+F*3.48,4.22,b+1,.023,.64,.023,Y,5);for(let k=0;k<5;k++){let j=T+F*(2.3+k*.92);o.box(j,1.37,b+.74,.104,.91,.114,Y),o.box(j,1.84,b+.74,.166,.097,.16,ne)}o.box(T+F*4.22,1.67,b+.74,3.97,.1,.13,Y),o.box(T+F*4.22,1.25,b+.74,3.93,.085,.11,Y)}o.box(T,4.07,b,11,.48,.24,Y),W(T,3.97,b+.64,f?"\u7AF9\u5F71\u4E66\u658B":"\u677E\u6708\u7985\u9662",2.74,.78),Z(C,T,b+3.09,4.4);{$(T,4.56,_,7.32,4.58,2.91,"#25323b");for(let F of[-1,1]){o.box(F*9.23,1.27,_+3.47,5.7,2.58,.6,"#f0daba"),o.box(F*9.23,2.61,_+3.47,5.9,.21,.91,K);let k=F*8.32;o.ell(k,1.54,_+3.82,.95,.95,.07,"#273e38");for(let j=0;j<18;j++){let re=Q=>[k+.95*Math.cos(Q*_e/18),1.54+.95*Math.sin(Q*_e/18),_+3.88];o.branch(re(j),re(j+1),.09,.09,"#627474",6)}F>0&&B(F*7.4,_+5.37,4.81,1,"#c46561")}}}if(e===4)Nd(n,o,h,i,r,Vt);else if(p)f?(pe(0,ce),Ad(n,o,h,i,r)):(xd(n,i,r),Xm(o,h,{plaque:W,steps:Z,lattice:ae,fire:R,eco:r,night:i,rock:G}));else{let T=(E,z,F,k,j,re,Q,he=!1)=>{let ge=z+j/2;o.box(E,.66+k*.5,z,F,k,j,Q);for(let xe of[-1,1]){let Ae=z+xe*j/2;o.tri([E-F*.5,.66+k,Ae],[E+F*.5,.66+k,Ae],[E,.66+k+re,Ae],Q),o.quad([E,.66+k+re,z-j*.57],[E,.66+k+re,z+j*.57],[E+xe*F*.569,.66+k-.25,z+j*.57],[E+xe*F*.569,.66+k-.25,z-j*.57],v?"#703d34":K),o.beam([E,.66+k+re,z+j*.575],[E+xe*F*.58,.66+k-.31,z+j*.575],.17,.145,oe),o.box(E+F*xe*.54,.66+k-.26,z,.19,.18,j*1.16,K);for(let we=0;we<18;we++)o.beam([E,.66+k+re,z+j*(we/17-.5)],[E+xe*F*.55,.66+k-.25,z+j*(we/17-.5)],.092,.105,v?"#ad5639":"#455666");if(he)for(let we=0;we<5;we++){let fe=F*(1.1-we*.219),be=.66+k+we*re*.218;o.box(E,be+.225,ge+.56,fe,.68,.4,Q),o.box(E,be+.59,ge+.56,fe+.15,.12,.49,oe)}}o.box(E,.66+k,z+j*.515,F*1.04,.129,.16,oe)},_=(E,z,F,k,j)=>{o.box(E,z,F,k+.25,j+.27,.19,oe),h.box(E,z,F+.13,k,j,.12,i?"#ffcb73":"#ffc577");for(let re=0;re<4;re++)o.box(E+k*(re/3-.5),z,F+.23,.055,j,.064,K);for(let re=0;re<5;re++)o.box(E,z+j*(re/4-.5),F+.23,k,.052,.066,K);o.box(E,z-j*.5-.11,F+.17,k+.53,.157,.43,oe),R(E,z,F+.29,k*1.48)},b=v?"#a35338":"#b7a787";o.box(0,.29,-9.8,13,.77,8.84,"#917c65"),Z(.84,0,-3.65,3.2),T(0,-9.6,6.17,6.2,6.51,2.95,b,v);for(let E of[-1,1]){T(E*4.53,-10.42,3.56,4.17,5.3,1.95,v?"#8b5142":"#b8a884"),o.box(E*4.81,6.55,-11.37,.87,3.55,1.13,b),o.box(E*4.81,8.33,-11.37,1.13,.26,1.36,K),_(E*4.54,2.56,-7.74,1.78,2.32),o.box(E*2.94,3.69,-6.32,.21,6.11,.16,oe);for(let z of[2.53,5.27])_(E*1.97,z,-6.27,1.16,1.9);L(E*1.17,1.69,-5.83,.86,!0);for(let z=0;z<18;z++)o.box(E*2.72,.95+.316*z,-6.29,.29+c()*.15,.127,.106,Ie(b,oe,.22))}_(0,5.27,-6.26,1.21,1.92),o.box(0,2.1,-6.21,1.9,2.87,.38,oe),o.box(0,2.04,-5.98,1.51,2.71,.22,K);for(let E=0;E<5;E++)o.box((E-2)*.26,2.14,-5.85,.04,2.27,.04,"#4b6564");W(0,3.68,-5.75,v?"\u78E8\u955C\u5C0F\u5C4B":"\u6D77\u5D16\u4E66\u623F",2.03,.6,K);let C=(E,z,F,k,j,re,Q)=>{for(let he=0;he<j;he++){let me=ge=>[E+k*Math.cos(ge*_e/j),z+k*Math.sin(ge*_e/j),F];o.branch(me(he),me(he+1),re,re,Q,6)}};h.ell(0,7.89,-5.68,.632,.632,.084,"#ffcb83"),C(0,7.89,-5.55,.65,24,.09,oe);for(let E=0;E<6;E++)o.branch([0,7.89,-5.48],[.66*Math.cos(E*Rt/3),7.89+.66*Math.sin(E*Rt/3),-5.48],.027,.027,K,5);if(R(0,7.89,-5.49,2.21),v){C(-5.9,1.71,-2.14,1.89,36,.105,Is),C(-5.9,1.71,-1.56,1.89,36,.105,Is);for(let z=0;z<12;z++){let F=z*Rt/6,k=-5.9+1.85*Math.cos(F),j=1.71+1.85*Math.sin(F);o.beam([-5.9,1.71,-1.5],[k,j,-1.5],.09,.098,"#733d2c"),o.box(k,j,-1.85,.38,.14,1.02,"#975d3c",[0,0,F])}o.tube(-5.9,1.72,-1.81,.28,1.22,.27,ne,12,[Rt/2,0,0])}else{let E=[4.21,2.39,-2.75];for(let z=0;z<3;z++)o.branch([4.21+Math.sin(z*2.09)*1.42,.11,-2.75+Math.cos(z*2.09)*1.42],E,.086,.07,Is,7);o.branch([3.66,2.07,-2.39],[5.94,3.47,-3.61],.142,.256,ne,12),o.branch([5.94,3.47,-3.61],[6.17,3.61,-3.74],.317,.31,K,12);for(let z=0;z<9;z++)o.box(-5.28+z*.47,.8,-1.93,.228,1.74,.156,oe),z<8&&o.box(-5.06+z*.47,.96,-1.93,.58,.164,.13,Is)}}let w=new kt({vertexColors:!0,side:tt});o.mesh(s,w,!0,!0),h.mesh(s,new st({vertexColors:!0,side:tt}),!1,!1),d.mesh(s,new st({transparent:!0,opacity:.31,depthWrite:!1}),!1,!1);let P=[];for(let T=0;T<(r?60:220);T++)P.push((c()-.5)*23,.5+4*c(),c()*27-10);let V=new Ye;V.setAttribute("position",new Te(P,3)),n.specks=new En(V,new di({color:"#ffde8d",size:i?.05:.025,transparent:!0,opacity:.84,blending:Qt,depthWrite:!1})),s.add(n.specks)}function Xm(n,e,{plaque:t,steps:i,lattice:r,fire:s,eco:a,night:l,rock:c}){let o="#913821",h="#324c51",d="#683325",u="#255854",p="#2d4949",f="#837963",v="#d4a353",m="#ebd1a0",g="#392825",x="#233c44",y="#4d716d",M=ht(74216),A=l?"#ffc355":"#f4cb78";function S(q,W,Z,$,ae,pe,w){let P=$-ae*.9,V=(_,b)=>Z+pe*(.32*b+.68*b*b)+Math.pow(Math.abs(_),4)*pe*(.197-.17*b),T=(_,b)=>[q+_*xt($,P,b),V(_,b),W];for(let _=0;_<4;_++){let b=_<2,C=_%2===0?1:-1,E=(k,j,re=0)=>[q+xt($,P,j)*(b?k:C),V(k,j)+re,W+ae*(b?C:k)*(1-j)],z=w?b?a?36:68:a?21:42:a?12:18,F=w?a?4:7:3;for(let k=0;k<z;k++){let j=k*2/z-1,re=j+2/z;for(let ge=0;ge<F;ge++){let xe=ge/F,Ae=(ge+1)/F,we=E(j,xe),fe=E(re,xe),be=E(re,Ae),Ee=E(j,Ae),Qe=en(x,.98+k%2*.17+M()*.09);!b&&ge===F-1?n.tri(we,fe,be,Qe):n.quad(we,fe,be,Ee,Qe);let ye=E(j+.64/z,xe,.052),je=E(j+.64/z,Ae,.052);(w||k%2===0)&&(n.quad(we,ye,je,Ee,y),n.quad(ye,E(j+1/z,xe),E(j+1/z,Ae),je,h))}if(n.quad(E(j,0),E(re,0),E(re,0,-.171),E(j,0,-.171),p),n.quad(E(j,0,-.135),E(re,0,-.135),E(re,.22,-.33),E(j,.22,-.33),d),!w||k%2)continue;n.beam(E(j,0,-.16),E(j,.22,-.31),.085,.096,o);let[Q,he,me]=E(j,0,-.085);b&&n.tube(Q,he,me,.082,.07,.082,"#526763",7,[Rt/2,0,0]),b&&C===1&&n.ell(Q,he,me+.057,.032,.033,.022,v)}if(b)for(let k of[-1,1]){for(let he=0;he<F;he++)n.branch(E(k,he/F,.056),E(k,(he+1)/F,.056),.088,.089,h,6);let[j,re,Q]=E(k,0);if(n.branch([j,re,Q],[j+.21*k,re+.29,Q+C*.16],.11,.041,y,7),w){n.tube(j,re-.35,Q,.018,.79,.018,d,5),n.tube(j,re-.79,Q,.137,.216,.058,v,7),n.ell(j,re-.98,Q,.045,.115,.038,"#ba5335");for(let he=1;he<4;he++){let[me,ge,xe]=E(k,he*.053,.148);n.ell(me,ge,xe,.073,.107,.107,he===1?v:y)}}}}for(let _ of[-1,1]){let b=T(_,1);if(n.branch([q,Z+pe+.091,W],[b[0],b[1]+.09,W],.145,.137,h,8),n.branch([q,Z+pe+.157,W],[b[0],b[1]+.156,W],.04,.048,v,5),w){for(let C=0;C<8;C++){let E=z=>[b[0]+_*(.06+.396*Math.sin(z*1.45)),b[1]+.15+.8*z*z,W];n.branch(E(C/8),E((C+1)/8),.223-C*.022,.198-C*.022,C%2?y:h,8)}n.ell(b[0]+_*.107,b[1]+.245,W+.183,.106,.118,.063,v)}}n.box(q,Z-.228,W,$*1.73,.178,ae*1.61,d),n.box(q,Z-.315,W,$*1.71,.09,ae*1.6,p)}function R(q,W,Z,$){n.box(q,W,Z,.61,.28,.67,d);for(let ae=0;ae<3;ae++){let pe=Z+$*ae*.38,w=W+.15+.236*ae,P=.81+ae*.284;n.box(q,w,pe,P,.151,.203,ae===1?u:o),n.box(q,w+.113,pe+$*.162,.263,.147,.701,ae===1?d:u),n.box(q,w+.121,pe+$*.513,.159,.095,.033,v);for(let V of[-1,1])n.box(q+P*.394*V,w+.126,pe,.203,.168,.22,ae===1?v:d),n.beam([q+.181*V,w-.039,pe],[q+P*.481*V,w+.151,pe],.112,.143,o)}n.beam([q,W-.38,Z],[q,W+.617,Z+$*1.016],.216,.165,d)}function L(q,W,Z,$){n.box(q,W,Z,.73*$,.088*$,.054,v);for(let ae of[-1,1])n.box(q+ae*.329*$,W,Z,.09*$,.09*$,.086,"#e7c478",[0,0,Rt/4]);n.box(q,W,Z+.018,.22*$,.22*$,.09,v,[0,0,Rt/4]),n.box(q,W,Z+.079,.119*$,.119*$,.042,"#317269",[0,0,Rt/4])}let I=-11.153,H=-7.02,J=1.087;n.box(0,.394,I,15.66,1.042,10.65,"#7f7663");for(let q=0;q<14;q++)n.box(-7.15+q*1.1,.537,-5.79,1.075,.456,.155,Ie(f,m,M()*.5));for(let[q,W,Z]of[[.109,15.97,10.98],[.793,15.77,10.98],[.965,16,11.15]])n.box(0,q,I,W,.176,Z,en(m,q<.9?.71:.93));i(J,0,-3.739,4.58);for(let q of[-1,1])n.beam([q*2.23,.22,-3.5],[q*2.078,1.058,-5.65],.223,.315,"#c1b394"),n.tube(2.16*q,.348,-3.807,.145,.504,.145,"#e3cb9a"),n.ell(2.16*q,.65,-3.807,.164,.143,.164,"#d8bf8c");n.box(0,2.86,I,13.93,3.766,6.71,"#89432c");let G=[-6.8,-5,-3.2,-1.39,1.39,3.2,5,6.8];for(let q of[-1,1]){let W=q===1?H:2*I-H;n.box(0,4.232,W,14.19,.519,.352,o),n.box(0,4.072,W+q*.19,13.91,.039,.02,v),n.box(0,4.434,W+q*.19,13.91,.038,.02,v);for(let Z=0;Z<G.length;Z++){let $=G[Z];n.tube($,2.693,W,.197,3.42,.16,"#9a3826",12),n.tube($,1.298,W,.298,.44,.24,"#958568",8);for(let w of[1.186,1.463,1.604,3.938,4.027])n.tube($,w,W,w<1.5?.282:.197,.074,w<1.5?.282:.197,v,8);if(R($,4.457,W,q),!Z)continue;let ae=(G[Z-1]+$)/2,pe=$-G[Z-1];if(n.box(ae,4.259,W+q*.199,pe-.393,.256,.064,u),L(ae,4.259,W+q*.246,.84),q===1)for(let w=0;w<3;w++)n.box(ae,4.638+.238*w,W+.118+.375*w,pe,.159,.227,w===1?u:d),w===2&&n.box(ae,4.691+.238*w,W+.242+.375*w,pe,.021,.043,v)}}let te=I+3.407;for(let q of[-5.916,-4.12,-2.291,2.291,4.12,5.916])n.box(q,2.503,te,1.66,2.938,.143,g),r(q,2.73,te+.123,1.51,1.873,6),n.box(q,1.443,te+.101,1.44,.484,.064,o),L(q,1.443,te+.142,.68),n.box(q,2.751,te+.181,.075,1.948,.091,u);for(let q of[-1,1]){n.box(q*.632,2.47,te+.038,1.237,2.783,.179,o),n.box(q*.633,2.491,te+.119,1.06,2.57,.076,"#b64126");for(let W=0;W<3;W++)for(let Z=0;Z<6;Z++)n.ell(q*(.236+.398*W),1.423+.412*Z,te+.169,.04,.041,.026,v);n.tube(.241*q,2.521,te+.224,.128,.058,.128,v,12,[Rt/2,0,0]);for(let W=0;W<12;W++){let Z=$=>[.241*q+.123*Math.sin($*_e/12),2.417+.123*Math.cos($*_e/12),te+.283];n.branch(Z(W),Z(W+1),.014,.014,"#6a421e",5)}for(let W=0;W<6;W++){let Z=q*(2.61+.917*W);n.box(Z,1.526,-5.933,.116,.919,.125,o),n.box(Z,2.004,-5.933,.188,.12,.187,p),n.ell(Z,2.094,-5.933,.075,.077,.075,v)}n.box(q*4.914,1.851,-5.931,4.696,.104,.151,o),n.box(q*4.914,1.359,-5.931,4.696,.135,.137,u);for(let W=0;W<15;W++)n.box(q*(2.718+W*.307),1.578,-5.931,.042,.43,.053,"#855331")}for(let q of[-1,1])for(let W of[2.3,5.925]){let Z=q*W,$=3.213,ae=H+.647;n.tube(Z,4.177,ae,.017,1.913,.017,"#4c3123",5),e.ell(Z,$,ae,.275,.37,.275,l?"#ff9442":"#d95329",null,0,!0);for(let pe=-2;pe<=2;pe++){let w=.276*Math.sqrt(1-(pe*.31)**2);n.tube(Z,$+.105*pe,ae,w,.013,w,"#a23521",12)}for(let pe of[-1,1])n.tube(Z,$+.335*pe,ae,.167,.063,.169,v,10);n.tube(Z,$-.495,ae,.066,.242,.026,"#cc4524",7),n.ell(Z,$-.406,ae,.039,.068,.039,v),s(Z,$,ae,l?1.85:.65)}n.box(0,4.104,H+.688,3.307,1.057,.186,g),n.box(0,4.104,H+.775,3.216,1,.089,v),t(0,4.104,H+.824,"\u677E\u6708\u7985\u9662",3.124,.927),S(0,I,5.831,8.615,5.995,3.106,!0);let O=-5.74,U=-.43;n.box(-7.261,.054,-4.431,9.004,.195,8.12,"#988e77");for(let q=-4;q<7;q++)for(let W=0;W<9;W++){let Z=-8.064+q*.801,$=-.79-W*.891;n.box(Z,.139,$,.77,.063,.855,Ie("#a29278","#d6c4a3",M()*.82))}for(let q of[-1,1]){let W=O+q*1.28;n.tube(W,1.38,U,.143,2.94,.118,o,10),n.tube(W,.275,U,.22,.513,.215,f,7);for(let ae of[.596,2.35])n.tube(W,ae,U,.155,.073,.159,v,9);n.beam([W,2.17,U],[W-.47*q,2.568,U],.115,.121,d);let Z=W+q*1.011;n.box(Z,.844,U-.146,1.995,1.74,.23,"#ebd5ac");for(let ae of[.195,1.719])n.box(Z,ae,U-.146,2.103,.158,.41,ae===.195?f:h);n.box(Z,1.837,U-.146,2.171,.132,.612,x);for(let ae=0;ae<16;ae++)n.branch([Z-1.013+ae*.134,1.902,U-.457],[Z-1.013+ae*.134,1.902,U+.147],.041,.044,y,5);let $=O+q*1.629;n.tube($,2.255,U+.362,.012,.793,.013,g,5),e.ell($,2.161,U+.364,.155,.217,.155,l?"#ffcc6b":"#d75833",null,0,!0);for(let ae of[1.939,2.382])n.tube($,ae,U+.362,.109,.044,.12,v,8);n.tube($,1.847,U+.36,.035,.177,.031,o,7),s($,2.155,U+.421,l?1.168:.37)}n.box(O,2.692,U,3.673,.267,.396,o),n.box(O,2.546,U,3.749,.076,.409,u),S(O,U,3.072,2.134,.921,.689,!1),t(O,2.558,U+.25,"\u897F\u9662\u8BFB\u5048",1.644,.51),n.box(-10.68,.845,-.57,3.15,1.74,.23,"#ebd5ac");for(let q of[.195,1.719])n.box(-10.68,q,-.57,3.21,.158,.41,q===.195?f:h);n.box(-10.68,1.837,-.57,3.26,.132,.612,x);for(let q=0;q<24;q++)n.branch([-12.23+q*.134,1.902,-.881],[-12.23+q*.134,1.902,-.277],.041,.044,y,5);for(let q of[-1,1]){let W=O+q*2.291;n.tube(W,.963,-.416,.488,.067,.487,h,20,[Rt/2,0,0]),n.tube(W,.963,-.374,.431,.053,.43,u,20,[Rt/2,0,0]);for(let Z=0;Z<6;Z++){let $=Z*Rt/3,ae=(pe,w)=>[W+pe*Math.sin($)+w*Math.cos($),.963+pe*Math.cos($)-w*Math.sin($),-.336];n.branch(ae(.04,0),ae(.261,.108),.024,.021,v,5),n.branch(ae(.04,0),ae(.261,-.108),.024,.021,v,5);for(let pe of[-1,1])n.branch(ae(.261,pe*.108),ae(.412,0),.021,.014,v,5)}}for(let q=0;q<6;q++){let W=-8.05+q*.923,Z=-.165+M()*.403;Math.abs(W-O)>1.13&&c(W,.018,Z,.298+M()*.189)}let B=6.013,Y=-3.01;n.box(B,.157,Y,4.28,.416,3.17,"#908577"),n.box(B,.411,Y,4.441,.122,3.26,"#d7c697");for(let q of[-1,1])for(let W of[-1,1]){let Z=B+q*1.577,$=Y+W*1.03;n.tube(Z,1.738,$,.127,2.733,.103,o,8),n.tube(Z,.601,$,.199,.255,.182,m,7),n.box(Z,2.941,$,.47,.169,.59,d),n.box(Z,3.129,$,.784,.216,.839,u)}n.box(B,2.78,Y,3.868,.266,.304,o),n.tube(B,2.545,Y,.087,.62,.076,v,7);let K="#576350";n.tube(B,1.75,Y,.598,1.249,.429,K,20),n.tube(B,2.385,Y,.431,.191,.164,K,20);for(let[q,W]of[[1.138,.672],[1.306,.594],[2.019,.489],[2.289,.469]])n.tube(B,q,Y,W,.054,W,"#b78740",20);for(let q=0;q<12;q++)n.ell(B+.489*Math.cos(q*_e/12),2.093,Y+.484*Math.sin(q*_e/12),.044,.044,.044,v);n.tube(B+.975,1.369,Y+.612,.094,1.26,.087,d,9,[0,.23,Rt/2]);for(let q of[.64,1.34])n.branch([B+q,1.369,Y+.612],[B+q,2.828,Y+.287],.015,.015,"#a28654");S(B,Y,3.519,2.673,2.088,1.379,!1);let ne=-9.92,oe=-17.941;n.tube(ne,.608,oe,3.147,1.251,2.78,"#8d8372",8);for(let q=0;q<5;q++){let W=2.516-q*.192,Z=1.028+q*2.507;n.tube(ne,Z+1.161,oe,W*.83,2.386,W*.73,"#b68550",8),n.tube(ne,Z+1.873,oe,W,.253,W*.97,o,8),n.tube(ne,Z+2.182,oe,W*1.179,.724,W*.69,h,8);for(let $=0;$<8;$++){let ae=_e*($+.5)/8,pe=T=>ne+Math.sin(ae)*T,w=T=>oe+Math.cos(ae)*T;e.box(pe(W*.727),Z+1.104,w(W*.727),.38,.804,.078,A,[0,ae,0]),n.box(pe(W*.723),Z+1.104,w(W*.723),.504,.955,.071,d,[0,ae,0]);let P=_e*$/8,V=(T,_)=>[ne+Math.sin(P)*W*T,Z+_,oe+Math.cos(P)*W*T];n.branch(V(.69,2.543),V(1.166,1.911),.082,.069,y,5),n.branch(V(1.166,1.911),V(1.28,2.015),.069,.031,y,5),a||n.tube(pe(W*.88),Z+1.756,w(W*.88),.035,.262,.046,v,6)}}n.tube(ne,14.706,oe,.159,3.006,.017,v,8);for(let q=0;q<5;q++)n.tube(ne,13.567+.303*q,oe,.513-q*.073,.191,.408-q*.056,h,8);n.ell(ne,16.302,oe,.128,.198,.128,v);let ce=Vt;for(let q=0;q<17;q++){let W=-8.618+q*.992;for(let Z of[-1.22,-.54])Math.abs(W)<1.88||ce(W,Z)<-.05||n.box(W,ce(W,Z)+.015,Z,.944,.084,.602,Ie("#9d9a86","#cabfa4",M()*.64),[0,M()*.022,.009])}for(let q=0;q<(a?32:80);q++){let W=(M()>.5?1:-1)*(2.37+M()*8),Z=4.4+M()*3.03-1.524,$=.102+M()*.244,ae=_e*M();if(!(Vt(W,Z)>-.704)){for(let pe=0;pe<9;pe++){let w=P=>[W+Math.sin(ae+P*.632)*$,-.437+M()*.032,Z+Math.cos(ae+P*.632)*$];n.tri([W,-.446,Z],w(pe),w(pe+1),Ie("#4d905c","#a5b65b",M()*.474))}if(q%4===0){n.ell(W,-.381,Z,.103,.081,.094,"#f2c775");for(let pe=0;pe<7;pe++){let w=pe*_e/7;n.ell(W+.082*Math.cos(w),-.359,Z+.082*Math.sin(w),.112,.079,.071,pe%2?"#f5b7ac":"#fbe2d8",[0,-w,.41])}}}}for(let q of[-1,1])for(let W=0;W<23;W++){let Z=q*(2.46+M()*7.36),$=-.011+M()*1.813,ae=ce(Z,$);if(!(ae<-.27)){W%4===0&&c(Z,ae-.11,$,M()*.4+.2);for(let pe=0;pe<5;pe++)n.ell(Z+.15*M(),ae-.04+M()*.09,$+.176*M(),.31,.17,.21,Ie("#275746","#9baf55",M()),[.18,M()*Rt,.11])}}}var yi=Math.PI,Xc=class{constructor(e){this.p=[],this.c=[],this.i=[],this.eco=e}shell(e,t,i,r){let s=this.p.length/3;for(let a=0;a<=t;a++)for(let l=0;l<e;l++){let c=i(l*_e/e,a),o=typeof r=="function"?r(l*_e/e,a,c):vi(r);if(this.p.push(...c),this.c.push(o.r,o.g,o.b),!a)continue;let h=s+(a-1)*e+l,d=s+(a-1)*e+(l+1)%e;this.i.push(h,d,h+e,d,d+e,h+e)}}rings(e,t,i=24,r=null){this.shell(this.eco?Math.max(10,Math.round(i*.65)):i,e.length-1,(s,a)=>{let[l,c,o,h=0,d=0]=e[a],u=[d+c*Math.sin(s),l,h+o*Math.cos(s)];return r?r(u,s,a):u},t)}oval(e,t,i,r,s,a,l,c=null,o=14){let h=this.eco?Math.max(8,Math.ceil(o*.67)):o,d=Math.max(6,Math.ceil(h*.66)),u=c&&new Dt().setFromEuler(new Ut(...c)),p=new D;this.shell(h,d,(f,v)=>{let m=(v/d-.5)*Math.PI,g=Math.max(.001,Math.cos(m));return p.set(Math.sin(f)*g*r,Math.sin(m)*s,Math.cos(f)*g*a),u&&p.applyQuaternion(u),[e+p.x,t+p.y,i+p.z]},l)}cord(e,t,i,r=.5,s=7,a=3){let l=new gr(e.map(g=>new D(...g))),c=(e.length-1)*(this.eco?Math.max(1,a-1):a),o=l.getTangent(0),h=new D(Math.abs(o.x)<.8?1:0,Math.abs(o.x)<.8?0:1,0),d=new D,u=new D,p=new D,f=this.p.length/3,v=this.eco?Math.max(4,s-2):s;this.shell(v,c,(g,x)=>{let y=x/c;g===0&&(l.getTangent(y,o),l.getPoint(y,u),h.addScaledVector(o,-o.dot(h)).normalize(),d.crossVectors(h,o).normalize());let M=typeof t=="function"?t(y):t*xt(1,r,y);return p.copy(u).addScaledVector(h,Math.sin(g)*M).addScaledVector(d,Math.cos(g)*M).toArray()},i);let m=f+v*c;for(let g=1;g<v-1;g++)this.i.push(f,f+g+1,f+g,m,m+g,m+g+1)}mesh(){let e=new Ye;e.setAttribute("position",new Te(this.p,3)),e.setAttribute("color",new Te(this.c,3)),e.setIndex(this.i),e.computeVertexNormals(),e.computeBoundingSphere();let t=new Je(e,new qn({vertexColors:!0,roughness:.78,metalness:.015,side:tt}));return t.castShadow=!0,t.receiveShadow=!0,t.name="SageCarving",t}};function qm(n,e){let t=e===0,i=e===1,r=e===2,s=e===3,a=["#534439","#22222a","#291b1b","#e0dbcc"][e],l=t?"#573a2f":s?"#a09893":a,c=["#d29463","#d9a16d","#d99a73","#dfb18f"][e],o="#3f271f",h=Ie(c,"#aa3a24",.22),d=Ie(c,"#70301d",.57),u=t?1.055:s?.937:1,p=r?1.03:.997,f=[[1.181,.02,.04,.097],[1.2,.082,.104,.102],[1.23,.135,.146,.08],[1.264,.167,.18,.064],[1.312,.19,.216,.037],[1.353,.213,.239,.024],[1.392,.233,.258,.016],[1.435,.253,.27,.008],[1.479,.256,.272,.002],[1.515,.258,.272,-.004],[1.552,.262,.28,0],[1.602,.266,.277,-.003],[1.666,.267,.272,-.013],[1.717,.252,.254,-.013],[1.772,.223,.234,-.022],[1.812,.181,.194,-.019],[1.843,.121,.135,-.019],[1.865,.06,.069,-.02],[1.87,.002,.002,-.02]],v=Ie(c,"#bd5339",.62);n.rings(f,(S,R,L)=>{let I=Math.max(0,Math.cos(S))**4,H=Math.exp(-(((Math.abs(L[0])-.162)/.056)**2+((L[1]-1.409)/.063)**2)),J=Math.exp(-(((Math.abs(L[0])-.096)/.085)**2+((L[1]-1.503)/.039)**2));return Ie(Ie(Ie(c,v,H),d,J*.31),d,(1-I)*.1+(R<4?.11:0))},44,(S,R,L)=>(S[0]*=u,S[2]*=p,(L===9||L===8)&&(S[2]-=.007*Math.pow(Math.cos(R),2)),s&&L>=5&&L<=7&&(S[0]*=.965),S));let m=n.cord.bind(n),g=n.oval.bind(n);for(let S of[-1,1]){let I=function(G,te,O=0){let U=1;for(;U<f.length-1&&te>f[U][0];)U++;let B=f[U-1],Y=f[U],K=(te-B[0])/(Y[0]-B[0]),ne=xt(B[3],Y[3],K)+xt(B[2],Y[2],K)*Math.sqrt(Math.max(0,1-(G*L/(xt(B[1],Y[1],K)*u))**2));return[G*L*S,te,ne*p+O]},R=S*(u*.252+.01);g(R,1.434,.005,.052,t?.116:.092,.045,c,[0,S*.29,-S*.27]),g(R+S*.009,1.443,.041,.028,.06,.008,d,[0,S*.33,-S*.27]),m([[R,1.475,.051],[R+.017*S,1.458,.055],[R-.009*S,1.411,.051]],.008,c);let L=u*(.97+(r?.04:0)),H=t?.009:s?.015:0,J=[I(.024,1.545+H),I(.061,1.561+H,.006),I(.112,1.567+H+S*.003,.006),I(.161,1.562,.005),I(.203,1.542,-.001)];if(m(J,G=>.001+.012*Math.pow(Math.sin(Math.PI*G),.8)*(s?1.16:1),l),t?(m([I(.045,1.489,-.002),I(.088,1.477,.003),I(.127,1.476,.003),I(.171,1.49,-.003)],G=>.0012+.005*Math.sin(G*Math.PI),o),m([I(.052,1.508,-.004),I(.102,1.504,.001),I(.144,1.507),I(.169,1.514,-.003)],.0027,d)):(g(S*.102*L,1.486,.237*p,.054,.022,.016,"#e5c8a9",[0,S*.43,0],20),g(S*.097*L,1.49,.252*p,.021,.019,.008,r?"#4b3128":"#486269",[0,S*.33,0]),g(S*.097*L,1.491,.257*p,.015,.016,.006,"#2e201d"),g(S*.097*L-.005,1.498,.263*p,.0045,.0045,.0025,"#ffeacc",null,9),g(S*.097*L+.004,1.481,.264*p,.0025,.0021,.0014,"#dec28a",null,8),m([I(.041,1.484),I(.082,1.504,.006),I(.115,1.507,.006),I(.161,1.495,.004),I(.176,1.488)],G=>.001+.0048*Math.sin(Math.PI*G),o),m([I(.046,1.482),I(.094,1.462,.004),I(.138,1.466,.004),I(.166,1.485)],.0026,d),m([I(.033,1.502),I(.076,1.523,.003),I(.127,1.527,.003),I(.179,1.496)],G=>4e-4+.0015*Math.sin(G*yi),Ie(c,d,.7)),s&&m([I(.048,1.461),I(.092,1.451,.001),I(.139,1.451),I(.159,1.463)],.0018,Ie(c,d,.76))),s||t){for(let G=0;G<2;G++)m([I(.169,1.474-G*.012),I(.191,1.471-G*.014,.002),I(.204,1.472-G*.02)],.0019,d);m([I(.052,1.376),I(.089,1.342,.001),I(.103,1.302)],.002,d)}}let x=s?.014:r?.011:t?-.003:0,y=[[1.377,.021,.285],[1.386,.034,.302],[1.397,.048,.318+x],[1.408,.051,.324+x],[1.418,.047,.322+x],[1.438,.038,.308+x*.89],[1.469,.033,.295+x*.76],[1.499,.034,.287+x*.56],[1.523,.042,.279+x*.22],[1.537,.044,.277],[1.548,.045,.27],[1.558,.044,.255]];n.shell(30,y.length-1,(S,R)=>{let[L,I,H]=y[R],J=Math.cos(S),G=Math.sin(S),te=.265-(L<1.4?.017:0),O=J<0?.228:xt(te-.006,H,Math.pow(J,R<5?2.4:4.1));return[I*G,L,O]},(S,R)=>Ie(c,h,Math.exp(-(((R-3)/3)**2))*.95));for(let S of[-1,1])g(S*.03,1.395,.269,.021,.016,.025,h,[.13,S*.21,.21*S],20),g(S*.027,1.386,.294,.009,.003,.005,"#7b4532");let M=t?.011:r?.004:s?.007:.005,A=r?.006:0;if(g(0,1.313,.255+A,.048,.011,.008,"#bb6e54"),m([[-.071,1.329+M,.24+A],[-.041,1.325,.258+A],[0,1.322,.264+A],[.042,1.325,.258+A],[.071,1.328+M*.73,.24+A]],S=>.001+.0036*Math.sin(Math.PI*S),"#7e4435"),s)for(let S=0;S<2;S++)m([[-.104,1.646+S*.036,.241-S*.01],[0,1.641+S*.036,.269-S*.009],[.104,1.646+S*.036,.241-S*.01]],.0018,d);if(i){n.rings([[1.646,.264,.275,-.016],[1.661,.296,.302,-.012],[1.7,.293,.302,-.012],[1.77,.305,.299,-.012],[1.86,.294,.291,-.024],[1.93,.252,.264,-.04],[1.956,.01,.01,-.04]],a,32),n.rings([[1.854,.201,.206,-.105],[1.947,.221,.251,-.091],[2.024,.193,.215,-.102],[2.042,.12,.18,-.101],[2.044,.004,.004,-.1]],"#222934",32);for(let S of[1.674,1.744])n.rings([[S,.299,.305,-.012],[S+.011,.302,.305,-.012]],"#465357",32);g(0,1.714,.302,.027,.031,.012,"#d8bf72"),g(0,1.714,.312,.021,.025,.009,"#63998a");for(let S of[-1,1]){m([[.086*S,1.276,.179],[.077*S,1.171,.234],[.048*S,1.027,.269],[.022*S,.905,.304]],.066,"#272328",.031);for(let R=0;R<7;R++){let L=.012*R;m([[S*(.002+L),1.278,.24],[S*(.007+L),1.164,.277],[S*(.001+L*.33),1.025,.308],[S*(.005+L*.25),.906+R*.014,.354]],.014,R%2?"#352d2a":"#221e22",.04)}m([[S*.001,1.36,.267],[S*.049,1.354,.261],[S*.084,1.324,.242],[S*.108,1.24,.21]],R=>.002+.014*Math.sin(R*Math.PI),a),m([[S*.225,1.471,.059],[S*.177,1.337,.152],[S*.113,1.246,.201]],.025,a,.42),m([[S*.256,1.64,.025],[S*.23,1.534,.112],[S*.224,1.45,.09]],.03,a)}}if(r){let S=["#271e22","#452a22","#55352a","#322022"];g(0,1.746,.14,.188,.089,.11,a,null,22);for(let R of[-1,1]){for(let L=0;L<6;L++){let I=L/5,H=S[L%4];m([[R*(.025+.145*I),1.813+I*.043,.163-.221*I],[R*(.206+.068*I),1.761,.18-.279*I],[R*(.252+.04*I),1.653,.096-.251*I],[R*(.228+.121*I),1.459,.11-.285*I],[R*(.283+.067*I),1.313,.11-.19*I],[R*(.23+.104*I),1.135,.12-.123*I],[R*(.331+.047*I),1.019,.13-.162*I]],J=>(.043+I*.034)*(.68+Math.sin(yi*J)*.48),H,1,10,5)}for(let L=0;L<7;L++){let I=L/6;m([[.007*R,1.757+.088*I,.239-.213*I],[.119*R,1.817+.078*I,.198-.13*I],[R*(.247+.043*I),1.746+.084*I,.159-.175*I],[R*.253,1.62,.092]],H=>.035+.029*Math.sin(yi*H),S[L%4],1,10)}for(let L=0;L<5;L++){let I=1.612-L*.131;g(R*(.279+.009*L),I,.05,.074,.091,.118,S[L%4],[.24,-R*.2,.33]),m([[R*.229,I+.074,.104],[R*.305,I+.026,.159],[R*.331,I-.041,.108],[R*.287,I-.045,.112]],.012,"#644138",.17)}}g(0,1.569,-.147,.311,.345,.208,a)}if(s){g(0,1.647,-.125,.286,.262,.191,a,null,22),g(-.016,1.816,-.017,.214,.098,.206,a,[0,.08,.056],24);for(let S of[-1,1]){g(S*.23,1.672,-.045,.075,.172,.184,a,[0,S*.08,S*.24],22);for(let R=0;R<13;R++){let L=R/12,I=R%3===0?"#b5ae9f":R%3===1?"#ebe2cf":a;m([[S*.181,1.706+L*.106,.133-.103*L],[S*(.229+L*.04),1.706+.081*L,.128-.177*L],[S*(.279+.024*Math.cos(L*18)),1.637+.132*L,.067-.249*L],[S*(.263+.036*Math.sin(L*9)),1.542+.151*L,-.087-.167*L]],H=>.029*(1-H)+.004,I),R<7&&m([[S*(.001+.005*R),1.362,.263],[S*.041,1.35+R*.001,.262],[S*.071,1.342-R*.001,.249],[S*.087,1.333-R*.002,.238]],H=>.001+.0076*Math.sin(yi*H),I),R<7&&m([[S*.032,1.56+R*.002,.276],[S*.11,1.578+R*.002,.256],[S*.169,1.552+R*.002,.206]],H=>.001+.0027*Math.sin(yi*H),I)}for(let R=0;R<14;R++){let L=R/13;m([[S*(.174+.017*L),1.749+L*.031,.139-.085*L],[S*(.242+.011*L),1.748+L*.037,.099-.064*L],[S*(.276+.021*L),1.667+L*.056,.046-.076*L],[S*(.284+.033*L),1.622+L*.053,-.022-.112*L],[S*.28,1.546+L*.019,-.048-.183*L]],I=>.001+.008*Math.sin(I*yi),R%3===1?"#aeaca4":"#f7efe1")}}for(let S=0;S<20;S++){let R=S/19;m([[.173+.028*R,1.749,.141-.173*R],[.106,1.806+.096*R,.176-.193*R],[-.057,1.811+.095*R,.202-.203*R],[-.185,1.743+.072*R,.153-.143*R],[-.254,1.677,.062-.155*R]],L=>.002+.016*Math.sin(Math.PI*L),S%4===0?"#bbb5a2":S%2===0?"#f4f0de":"#ddd8c8",1,8,5)}for(let S=0;S<9;S++){let R=S/8;m([[.153,1.761,.165],[.086,1.801+.039*R,.211-.041*R],[-.033,1.792+.063*R,.228-.056*R],[-.161,1.75+.04*R,.196-.039*R],[-.228,1.69,.097]],L=>.001+.0056*Math.sin(yi*L),S%3===0?"#c9c1ad":S%3===1?"#f0e7d3":"#e0d7c7",1,6,5)}}}function Ym(n,e){let t=e===0,i=e===1,r=t||i,s=["#bd601d","#295761","#24313a","#354559"][e],a=["#853f21","#193941","#172228","#25303d"][e],l=["#e9b450","#98c4b4","#c3bc9c","#788389"][e],c=t?"#dda143":"#ece1c6",o=["#d29463","#d9a16d","#d99a73","#dfb18f"][e],h=n.oval.bind(n),d=n.cord.bind(n);h(0,.135,0,.657,.115,.471,r?"#a04728":"#5a372d",null,24);for(let u of[-1,1])h(u*.327,.305,.17,.348,.16,.283,a,[.13,-.4*u,-.085*u],20),h(u*.255,.3,.316,.306,.145,.183,s,[.1,-.35*u,.23*u],20);if(n.rings([[1.004,.138,.12,.018],[1.187,.117,.118,.032],[1.296,.122,.128,.029]],Ie(o,"#4c2116",.25),24),n.rings([[.23,.45,.29],[.395,.426,.289],[.54,.341,.254],[.74,.312,.236],[.956,.364,.226],[1.054,.399,.202],[1.136,.315,.17],[1.178,.171,.126],[1.163,.095,.107]],(u,p)=>Ie(s,a,.12+.24*(Math.cos(u*9+p*.26)+1)),44,(u,p,f)=>[u[0],u[1],u[2]+Math.cos(9*p+1.05-f*.14)*.011]),r){for(let u of[1,-1]){let p=[[u*.129,1.148,.079],[u*.112,1.063,.183],[u*.034,.945,.237],[-u*.092,.793,.24],[-u*.25,.591,.178]];u===-1&&p.splice(3,2,[-u*.046,.812,.17]),d(p,.061,c,.94,11);let f=p.map(([v,m,g],x)=>[v+u*.067,m-.017,g+.009+x*.001]);d(f,.066,t?u===-1?"#9e3618":"#c36b22":s,.9,12),d(f.map(([v,m,g])=>[v-u*.035,m-.019,g+.053]),.009,l,.89)}if(t){let u=[[.246,1.112,.08],[.275,1.016,.182],[.205,.867,.224],[.075,.748,.282],[-.11,.636,.286],[-.263,.567,.223]];for(let p=0;p<7;p++){let f=(p-3)/3;d(u.map(([v,m,g],x)=>[v+.079*f*(1-x/5),m+.074*f*(x/5),g+.016*Math.cos(f*yi)]),.035,p===0||p===6?"#c28a32":"#9d361a",.95)}for(let p=0;p<23;p++){let f=p/22*2.88+.13;h(.245*Math.cos(f),1.129-.41*Math.sin(f),.133+.213*Math.sin(f),.027,.027,.027,p%6?"#623722":"#b27b32",null,10)}d([[0,.695,.353],[0,.657,.378],[0,.578,.386]],.019,"#99502c",.45)}else n.rings([[.483,.385,.286],[.567,.35,.274]],"#51322c"),h(0,.528,.283,.086,.04,.019,"#bf9d58")}else{n.rings([[.62,.124,.029,.225],[.98,.139,.044,.207],[1.145,.154,.068,.164],[1.2,.076,.052,.097]],c,24);for(let u of[-1,1])d([[u*.17,1.134,.084],[u*.18,1.04,.179],[u*.107,.872,.225],[u*.025,.656,.275]],p=>.022+.038*Math.sin(Math.PI*p),a),d([[u*.188,1.134,.085],[u*.155,1.009,.22],[u*.105,.864,.281],[u*.014,.669,.297]],.006,l,.8),e===2?(h(u*.096,1.107,.219,.103,.138,.033,c,[-.34,.17*u,u*.16],20),d([[u*.017,1.181,.19],[u*.036,1.041,.267],[u*.078,.88,.289]],.034,c,.72)):h(u*.057,1.082,.248,.079,.042,.042,"#824036",[0,-u*.18,-u*.178]);e===3&&h(0,1.075,.263,.038,.034,.042,"#643833");for(let u=0;u<3;u++)h(-.044,.63+u*.099,.288,.015,.015,.011,"#a98c54")}for(let u of[-1,1]){let p=.493+(u>0?.012:0);h(u*.404,.839,.083,.174,.336,.183,s,[.174,0,.29*u],24);let f=e===2&&u>0||e===3&&u<0,v=[u*.47,.672,.142],m=t?[u*.355,.677,.312]:[u*.426,.669,.296],g=t?[u*.137,.812,.409]:f?[u*.274,.706,.412]:[u*.264,.622,.423],x=n.eco?10:12;if(d([v,m,g],M=>r?.165-.01*M:.146-.045*M,(M,A)=>A===x-2?Ie(s,l,.65):A===x?vi(a):Ie(s,a,.16*(1+Math.cos(M*5+A*.15))),.88,18,6),t){d([[u*.208,.769,.392],[u*.174,.788,.405],[u*.138,.816,.419]],.122,c,.86,16),d([[u*.137,.808,.412],[u*.058,.864,.441]],.056,o,.88,12),h(u*.044,.921,.449,.046,.094,.067,o,[.01,0,u*.24],20);for(let M=0;M<4;M++){let A=.407+M*.029,S=[.125,.137,.123,.089][M];d([[u*.039,.956,A],[u*.028,.989+S*.38,A],[u*.015,.965+S,A-.002]],.016,o,.84,8),h(u*.015,.965+S,A-.002,.014,.014,.014,o)}d([[u*.077,.882,.439],[u*.073,.92,.402],[u*.047,.965,.374]],.022,o,.72,8);continue}if(f){let M=[u*.192,.721,.503];d([[u*.325,.695,.375],[u*.266,.708,.438],[u*.237,.708,.458]],.084,c,.89,17),d([[u*.263,.705,.437],M],.057,o,.93,12),h(...M,.063,.058,.07,o,[0,u*.37,-.76*u],17);for(let A=0;A<4;A++){let S=.153+A*.021,R=.755-A*.021;d([[u*S,R,.532],[u*(S-.032),R-.009,.562],[u*(S-.027),R-.046,.546]],.0155,o,.88,8)}if(d([[u*.177,.736,.486],[u*.127,.722,.498],[u*.124,.705,.533]],.022,o,.69,8),e===2){d([[.155,.66,.536],[.132,.82,.522]],.013,"#c48a30",.92);let A=[];for(let S=0;S<=18;S++)A.push([.123+.083*Math.cos(_e*S/18),.9+.083*Math.sin(_e*S/18),.521]);d(A,.007,"#d6a443",1,6,2),h(.123,.9,.521,.081,.08,.005,"#689998",null,24),h(.099,.944,.527,.022,.005,.004,"#eaeac0",[0,0,.47])}else d([[-.078,.553,.652],[-.139,.715,.526],[-.226,.909,.391]],.01,"#33251e",.92),d([[-.078,.553,.652],[-.093,.591,.619]],.005,"#b88d46",2.12),d([[-.195,.842,.444],[-.199,.854,.431]],.013,"#efc362",1);continue}let y=[u*.178,.589,p];d([[u*.312,.622,.395],[u*.279,.619,.429],[u*.222,.603,.457]],r?.116:.081,c,.82,17),d([[u*.251,.615,.432],[u*.22,.604,.452]],r?.106:.073,r?l:c,.93,19),d([[u*.24,.6,.447],y],.058,o,.93,12),h(...y,.081,.046,.069,o,[0,u*.37,.082*u],18);for(let M=0;M<4;M++){let A=u*(.125+M*.034),S=p+.025-.009*M;d([[A,.582,S],[A-.015*u,.566,S+.042],[A-.029*u,.541,S+.077-(M>2?.021:0)]],.018,o,.78,8),h(A-.029*u,.541,S+.077-(M>2?.021:0),.014,.013,.015,o)}d([[u*.139,.594,p-.033],[u*.09,.578,p-.015],[u*.065,.552,p+.008]],.023,o,.75,8)}}function kd(n,e){let t=new Xc(e);return Ym(t,n),qm(t,n),t.mesh()}var mn=Math.PI;function Io(n,e,t,i,r,s,a,l,c){let o=document.createElement("canvas");o.width=a,o.height=l;let h=o.getContext("2d");c(h,a,l);let d=new Nt(o);d.colorSpace=et;let u=new Je(new ut(r,s),new st({map:d,toneMapped:!1}));return u.position.set(e,t,i),n.add(u),u}function zd(n,e,t,i,r){let s=ht(813+i),a=i<2;n.fillStyle=r?"#081f33":"#eec897",n.fillRect(0,0,e,t);let l=n.createLinearGradient(0,0,0,t);if(l.addColorStop(0,r?"#102445":["#81aaae","#67a7ac","#658996","#8599b0"][i]),l.addColorStop(.63,r?"#536480":["#ffebc2","#e6ecc8","#eeb890","#ffdbc4"][i]),l.addColorStop(.81,r?"#435b66":"#efd6b8"),l.addColorStop(1,r?"#1c3b46":"#517175"),n.fillStyle=l,n.fillRect(0,0,e,t),r)for(let u=0;u<160;u++)n.fillStyle="rgba(234,238,255,"+(.22+s()*.72)+")",n.beginPath(),n.arc(s()*e,s()*t*.6,.34+s()*1.41,0,_e),n.fill();let c=.7*e,o=.295*t,h=n.createRadialGradient(c,o,0,c,o,t*.32);h.addColorStop(0,r?"#bcd5f4b3":"#fff8d8e8"),h.addColorStop(1,r?"#709abb00":"#ffce7000"),n.fillStyle=h,n.fillRect(0,0,e,t),n.beginPath(),n.arc(c,o,t*.065,0,_e),n.fillStyle=r?"#dfedff":"#fffae8",n.fill();let d=r?["#425779","#384e65","#283f59","#1a3543"]:["#d9bf9e","#a3a790","#748e83","#426563"];for(let u=0;u<4;u++){n.beginPath(),n.moveTo(0,t);let p=s()*_e;for(let f=0;f<=e;f+=3){let v=a?1:.62,m=(.46+u*.078+v*(.087*Math.sin(p+f*.013)+.04*Math.cos(1.34*p+f*.026)+.021*Math.sin(f*.064+p)+s()*.008))*t;n.lineTo(f,m)}n.lineTo(e,t),n.closePath(),n.fillStyle=d[u],n.fill()}if(i===0){n.fillStyle=r?"#142a3f":"#426365";let u=e*.255;for(let p=0;p<5;p++){let f=t*(.602-p*.056),v=t*(.063-p*.0073);n.fillRect(u-v*.67,f,v*1.34,t*.059),n.beginPath(),n.moveTo(u-v,f),n.lineTo(u-v*1.21,f-t*.014),n.quadraticCurveTo(u,f-t*.002,u+v*1.21,f-t*.014),n.lineTo(u+v,f),n.lineTo(u+v*.68,f+4),n.lineTo(u-v*.68,f+4),n.closePath(),n.fill(),n.fillStyle=r?"#f6c376":"#ffe2a9";for(let m=-1;m<2;m++)n.fillRect(u+v*.37*m-2.5,f+t*.009,5,t*.018);n.fillStyle=r?"#142a3f":"#426365"}n.fillRect(u-2,t*.33,4,t*.059),n.beginPath(),n.arc(u,t*.33,5,0,_e),n.fill()}if(!a){if(n.fillStyle=r?"#213b51":"#7ea5a7",n.fillRect(0,t*.681,e,t*.319),i===2)for(let u=0;u<12;u++){let p=u*e/12,f=t*(.395+s()*.176),v=e/12-3;n.fillStyle=r?u%2?"#2a3649":"#344257":u%2?"#96594a":"#9f7557",n.fillRect(p,f,v,t*.682-f);for(let m=0;m<4;m++)n.fillRect(p+m*7,f-9*(1+m),v-m*14,10);n.fillStyle=r?"#deb675":"#ffdd9b";for(let m=0;m<3;m++){for(let g=0;g<3;g++)s()>.33&&n.fillRect(p+9+m*17,f+g*24+10,8,15);n.fillStyle=r?"#e8bd8750":"#ffdda840",n.fillRect(p+9+m*17,t*.689,8,s()*100+9)}}else{let u=e*.205,p=t*.636;n.fillStyle=r?"#142937":"#47676b",n.beginPath(),n.moveTo(0,p-34),n.lineTo(u+18,p-12),n.lineTo(u+84,p+43),n.lineTo(0,p+42),n.fill();for(let f=0;f<5;f++)n.fillStyle=f%2===0?r?"#9e9da6":"#f8eace":"#a94831",n.fillRect(u-17+f*1.35,p-28-f*22,34-f*2.7,23);n.fillStyle="#ffdf83",n.fillRect(u-10,p-131,20,17),n.fillStyle="#3d4450",n.fillRect(u-13,p-138,26,8),n.fillStyle=r?"#e6ccb6":"#fff1ce",n.beginPath(),n.moveTo(.766*e,.732*t),n.lineTo(.82*e,.65*t),n.lineTo(.816*e,.732*t),n.fill()}for(let u=0;u<270;u++)n.fillStyle=r?"#759cb144":"#ddefd56e",n.fillRect(s()*e,t*(.68+s()*.32),s()*51,1+s()*2)}if(i===1)for(let u=0;u<8;u++){n.save(),n.translate(u%2?e*.91:e*.13,t),n.rotate((s()-.5)*.47),n.fillStyle=r?"#1c4244":"#376548",n.globalAlpha=.8;for(let p=0;p<7;p++){n.fillRect(-3,-p*128,7,126);for(let f=0;f<5;f++)n.save(),n.translate(0,-p*128),n.rotate((1.2*s()+.4)*(f%2?1:-1)),n.beginPath(),n.ellipse(0,-39,4,44,0,0,_e),n.fill(),n.restore()}n.restore()}else{n.strokeStyle=r?"#b4cad8":"#657c6e",n.lineWidth=3;for(let[u,p]of[[.33,.34],[.27,.3],[.245,.371]])n.beginPath(),n.moveTo(u*e-13,p*t-6),n.lineTo(u*e,p*t),n.lineTo(u*e+16,p*t-8),n.stroke()}}function Gd(n,e,t,i,r,s,a,l,c="#d8b062"){n.box(e,t,i,r-.026,s-.017,a-.014,"#e7cf9f");for(let o of[-1,1])n.box(e,t+s*.5*o,i,r,.014,a,l);n.box(e-r*.5,t,i,.021,s,a,l),n.box(e,t,i+a/2,r,s,.012,l);for(let o of[-.39,-.31,.3,.39])n.box(e+o*r,t,i+a/2+.009,.009,s,.005,c)}function Zm(n,e,t,i){let l="#ce8b37",c="#483831",o=new mt(951),h;function d(p,f,v,m,g,x,y,M=_e,A=36){let S=R=>[f+Math.sin(R)*g,v+Math.cos(R)*g,m];for(let R=0;R<A;R++)p.branch(S(M*R/A),S(M*(R+1)/A),x,x,y,6)}if(e===0){t.ell(-.63,.535+.035,.03,.247,.053,.185,"#af3f2a",[0,.08,0],0,!0),t.tube(-.63,.535+.066,.03,.212,.028,.202,l,18),t.ell(-.63,.535+.173,.03,.202,.155,.147,"#b46836",[0,-.24,0],0,!0),t.ell(-.63,.535+.194,.03+.128,.16,.013,.018,"#452717",[0,-.24,0]);for(let p of[-1,1])t.ell(-.63+p*.127,.535+.191,.03+.117+p*.027,.033,.031,.023,"#572b1d"),t.ell(-.63+p*.056,.535+.302,.03,.075,.048,.051,"#7f412a");for(let p=0;p<7;p++){let f=mn*(p-3)/8;t.ell(-.63+.088*Math.sin(f),.535+.138+.047*Math.cos(f),.03+.131,.006,.005,.007,"#efb474")}o.branch([-.016,.008,.013],[.337,.088,.015],.014,.009,"#905531",8),o.ell(.344,.091,.018,.049,.045,.045,"#e8c69c",void 0,0,!0),h=[-.63-.363,.535+.326,.03],t.tube(-.63-.36,.535+.159,.03,.026,.327,.021,c,9),t.tube(-.63-.36,.535+.023,.03,.072,.046,.059,l,9),t.tube(-.63-.36,.535+.321,.03,.044,.038,.036,l,9)}else if(e===1){t.box(-.63,.535+.033,.03,.417,.066,.264,c,[0,.25,0]),t.tube(-.63-.046,.535+.064,.03,.112,.003,.112,"#292921",21),t.tube(-.63-.046,.535+.069,.03,.081,.002,.081,"#111e25",21),t.box(-.63+.105,.535+.077,.03+.004,.056,.018,.193,"#1f292a",[0,.24,0]);for(let p=0;p<5;p++)t.box(-.63+.081+p*.008,.535+.088,.03-.07+p*.028,.024,.004,.008,l,[0,.3,0]);o.branch([0,0,0],[-.173,.33,-.012],.014,.013,"#bd753c",10),o.branch([-.18,.339,-.012],[-.191,.37,-.014],.014,.014,l),o.branch([0,0,0],[.03,-.055,.001],.018,.006,"#d5b587",8),o.branch([.025,-.045,.001],[.043,-.079,.001],.009,.001,"#181c20",8),h=[-.63-.08,.535+.152,.03],t.tube(-.63-.219,.535+.182,.03-.041,.02,.36,.021,c,9),t.tube(-.63-.219,.535+.028,.03-.041,.066,.048,.051,l,9),t.branch([-.63-.219,.535+.335,.03-.041],[-.63-.161,.535+.333,.03],.016,.01,l,7)}else if(e===2){t.box(-.63,.535+.028,.03,.43,.057,.24,c),t.box(-.63,.535+.071,.03,.286,.032,.169,l),t.tube(-.63,.535+.172,.03,.035,.171,.026,l,12),d(t,-.63,.535+.347,.03,.194,.014,c);for(let p=0;p<12;p++){let f=_e*p/12;t.ell(-.63+.18*Math.sin(f),.535+.347+.18*Math.cos(f),.03+.013,.006,.006,.006,l)}d(o,0,0,0,.156,.012,l),o.tube(0,0,0,.149,.015,.149,"#609a9c",36,[mn/2,0,0]),o.ell(-.066,.076,.016,.041,.009,.006,"#ddf3d7",[0,0,.69]),o.branch([-.154,0,0],[.154,0,0],.003,.003,"#c9dfbb"),h=[-.63,.535+.347,.03]}else{for(let p=0;p<3;p++){let f=p*_e/3;t.branch([-.63+.169*Math.cos(f),.535,.03+.15*Math.sin(f)],[-.63,.535+.249,.03],.019,.014,c),t.tube(-.63+.169*Math.cos(f),.535+.014,.03+.15*Math.sin(f),.026,.033,.023,l,8)}t.tube(-.63,.535+.278,.03,.048,.107,.026,l,11),o.tube(0,0,0,.042,.46,.071,l,16,[0,0,1.16]),o.tube(-.213,.092,0,.081,.035,.081,c,16,[0,0,1.16]),o.tube(-.232,.1,0,.064,.006,.064,"#4d7483",16,[0,0,1.16]),o.tube(.211,-.092,0,.056,.025,.056,c,16,[0,0,1.16]),o.tube(.247,-.107,0,.034,.066,.034,l,15,[0,0,1.16]),h=[-.63,.535+.335,.03]}let u=o.mesh(n.scene,new qn({vertexColors:!0,roughness:.42,metalness:.12}),!0,!0);u.name="SageDeskObject",u.position.set(...h),n.object=u,n.objectBase=u.position.clone(),n.anchors.object=[-.63,.535+[.2,.17,.32,.29][e],.03,.258]}function Vd(n,e,t,i){if(e===4)return Fd(n,t,i);let{scene:r}=n,s=e<=1,a=e===0,l=e===1,c=ht(354+e),o=new mt(513),h=new mt(336),d=n.glows=[],u=["#773a23","#714537","#563322","#52342a"][e],p="#be965a",f=["#53917a","#869d87","#6d88a2","#cb9d5e"][e],v=["#c28246","#a9997b","#7b5b46","#45625f"][e],m=["#8b4027","#356662","#40636c","#a94938"][e],g="#422a21",x="#f2d9a4";r.background=new Ce(t?"#1d2733":"#ac7d52");let y=new $t(t?"#ffd3a2":"#ffe6c0",t?2.12:2.29);y.position.set(-1.44,2.36,1.33),y.target.position.set(.15,.72,-.6),y.castShadow=!i,y.shadow.mapSize.set(1024,1024),Object.assign(y.shadow.camera,{left:-2.31,right:2.31,top:2.45,bottom:-2.17,near:.68,far:9}),y.shadow.camera.updateProjectionMatrix(),y.shadow.bias=-38e-5,y.shadow.normalBias=.01;let M=new $t(t?"#a9cfff":"#ffdc9a",t?2.25:2.49);M.position.set(1.9,2.82,-2.22),r.add(y,y.target,M,new Yn(t?"#c5c3df":"#ffe4d0","#d59c70",t?.96:1.21));let A=new $t("#c5daf9",t?.67:.97);A.position.set(2,.95,1.18),r.add(A);for(let O=0;O<27;O++){let U=-3.91+O*.3;o.box(U,-.063,0,.294,.122,7,Ie(u,"#bd8050",c()*.55))}o.box(0,3.51,0,7.91,.176,6.8,g),o.box(0,1.74,-2.88,7.86,3.5,.16,v);for(let O of[-1,1]){o.box(3.52*O,1.72,0,.16,3.47,6.2,v);for(let U of[-2.6,-.64,1.8])o.box(3.33*O,1.72,U,.2,3.46,.2,u);for(let U of[.18,.58,2.9,3.2])o.box(3.36*O,U,.1,.14,.154,5.79,u)}for(let O of[.15,.48,2.93,3.17])o.box(0,O,-2.7,7.37,.14,.17,u);for(let O of[-1.87,-.33,1.14])o.box(0,3.21,O,7.1,.24,.183,u);for(let O of[-2.97,-1.265,1.265,2.97]){o.tube(O,1.67,-2.61,.119,3.43,.12,u,10);for(let U of[.2,.35,2.87,3.04])o.tube(O,U,-2.61,.147,.073,.146,p,10)}if(s){if(a){for(let U of[-1,1]){let B=U*1.994;o.box(B,1.686,-2.769,1.291,2.44,.084,"#28413d");for(let Y of[-1,1]){let K=B+.485*Y;o.box(K,1.651,-2.687,.035,2.53,.062,p),o.box(K+.093*Y,1.651,-2.681,.028,2.53,.058,"#72462b");for(let ne=0;ne<11;ne++)o.box(K+.049*Y,.526+ne*.224,-2.659,.103,.103,.021,u,[0,0,mn/4]),o.box(K+.049*Y,.526+ne*.224,-2.642,.037,.037,.015,"#bc9255",[0,0,mn/4])}}for(let U=0;U<3;U++)o.box(0,2.961+U*.114,-2.395,6.62,.095,.22,U===1?p:u);for(let U=-8;U<=8;U++){let B=U*.364;o.box(B,3.023,-2.249,.153,.153,.042,"#29544c",[0,0,mn/4]),o.box(B,3.023,-2.219,.079,.079,.046,p,[0,0,mn/4])}}let O=Io(r,0,1.765,-2.655,2.37,2.37,768,768,(U,B,Y)=>{U.save(),U.beginPath(),U.arc(B/2,Y/2,B/2,0,_e),U.clip(),zd(U,B,Y,e,t),U.restore()});O.material.alphaTest=.45;for(let U=0;U<3;U++){let B=[1.19,1.09,1.235][U],Y=[.065,.012,.024][U];for(let K=0;K<64;K++){let ne=oe=>[Math.sin(oe*_e/64)*B,1.765+Math.cos(oe*_e/64)*B,-2.56];o.branch(ne(K),ne(K+1),Y,Y,U===0?u:p,7)}}for(let U of[-1,1]){for(let B of[.8,.91,.97]){let Y=2*Math.sqrt(1.3456-B*B);o.box(B*U,1.765,-2.55,.034,Y,.04,u)}for(let B=-3;B<=3;B++)o.box(.91*U,1.765+B*.198,-2.54,.27,.027,.044,u);Io(r,1.973*U,1.651,-2.661,.716,2.11,256,762,(B,Y,K)=>{if(B.fillStyle=l?"#d6c8aa":"#f1d9a8",B.fillRect(0,0,Y,K),B.strokeStyle="#a58855",B.lineWidth=3,B.strokeRect(19,17,Y-38,K-34),a){B.lineWidth=1,B.strokeRect(24,22,Y-48,K-44),B.fillStyle="#aa925369",B.strokeStyle="#b69e63",B.lineWidth=1.3;for(let ce=-3;ce<=3;ce++)B.beginPath(),B.moveTo(128,712),B.quadraticCurveTo(119+ce*23,664,128+ce*24,623+Math.abs(ce)*16),B.quadraticCurveTo(167+ce*21,673,128,712),B.fill(),B.stroke()}let ne=a?U<0?"\u677E\u98CE\u5165\u5EA7":"\u660E\u6708\u5728\u5FC3":U<0?"\u77E5\u884C\u5408\u4E00":"\u4E8B\u4E0A\u78E8\u70BC";B.font="bold 114px KaiTi, STKaiti, SimSun, serif",B.textAlign="center",B.fillStyle="#3e3932",[...ne].forEach((ce,q)=>B.fillText(ce,128,142+117*q));let oe=a&&U===1?175:46;B.fillStyle="#a74128",B.fillRect(oe,532,48,48),B.font="36px SimSun, serif",B.fillStyle="#f2e2bb",B.fillText("\u6797",oe+24,569)});for(let B of[.57,2.721])o.tube(1.973*U,B,-2.651,.043,.866,.042,u,9,[0,0,mn/2])}}else{Io(r,0,1.754,-2.662,2.421,2.38,768,768,(O,U,B)=>zd(O,U,B,e,t));for(let O=0;O<7;O++){let U=-1.204+O*.401;O!==3&&o.box(U,1.756,-2.589,O%2?.033:.064,2.469,.061,u),O!==1&&O!==3&&O!==5&&o.box(0,1.756+U,-2.579,2.421,.061,.062,u)}o.box(0,.55,-2.58,2.65,.15,.42,u);for(let O of[-1,1]){let U=2.167*O;o.box(U,1.564,-2.622,1.52,2.93,.23,g);for(let B of[-.754,.754])o.box(U+B,1.531,-2.383,.106,3.06,.45,u);for(let B=0;B<5;B++){let Y=.215+.544*B;o.box(U,Y,-2.41,1.52,.085,.45,u);for(let K=0;K<13;K++){let ne=.244+c()*.19,oe=U-.642+K*.108,ce=["#703528","#3c5241","#475269","#965130","#6d4132","#85745c"][(K+B*2)%6];o.box(oe,Y+ne/2+.041,-2.386,.097,ne,.29,ce);for(let q of[.05,ne-.05])o.box(oe,Y+q+.04,-2.23,.09,.016,.017,p)}}}}for(let O of[-1,1]){let U=1.626*O,B=-1.765;o.box(U,.47,B,.83,.114,.62,u);for(let ne of[-1,1])for(let oe of[-1,1])o.box(U+ne*.335,.235,B+oe*.226,.076,.463,.077,g);if(O<0){o.tube(U,.656,B,.116,.254,.169,f,12),o.tube(U,.827,B,.17,.105,.074,f,12),o.tube(U,.949,B,.076,.156,.063,f,12);for(let ne=0;ne<7;ne++){let oe=[U+.334+.14*(c()-.5),1.196+.13*c(),B+.35*(c()-.5)];o.branch([U,.987,B],oe,.012,.005,"#3c6242",6);for(let ce=0;ce<4;ce++){let q=.46+ce*.104;o.ell(xt(U,oe[0],q)+(ce%2?.061:-.061),xt(.987,oe[1],q),xt(B,oe[2],q),.114,.031,.053,Ie("#3a5941","#91a55b",c()),[0,ce*.31,ce%2?.41:-.41])}if(ne%2===0)for(let ce=0;ce<6;ce++)o.ell(oe[0]+.048*Math.sin(ce*1.047),oe[1],oe[2]+.048*Math.cos(ce*1.047),.04,.039,.035,l?"#e3a49c":"#ead3a3")}}else{for(let ne=0;ne<3;ne++)Gd(o,U,.58+ne*.095,B,.57,.077,.339,[m,"#425059","#775439"][ne]);o.tube(U,.853,B,.077,.104,.143,f,11),o.tube(U,.911,B,.147,.022,.158,p,10),a?(o.branch([U,.885,B],[U-.07,1.178,B],.006,.005,g),h.ell(U-.07,1.182,B,.007,.009,.007,"#ed863e")):o.ell(U,.98,B,.068,.088,.072,"#c3683b")}let Y=(s?1.068:1.31)*O,K=-1.24;o.tube(Y,2.797,K,.009,1.07,.01,p,6);for(let ne of[2.048,2.434])o.tube(Y,ne,K,.139,.039,.134,u,10);if(s){h.ell(Y,2.247,K,.157,.222,.157,t?"#ffc669":"#ffdb8b",void 0,0,!0);for(let ne=-2;ne<3;ne++){let oe=.149*Math.sqrt(1-(ne*.28)**2);o.tube(Y,2.247+ne*.062,K,oe,.008,oe,"#a66a3a",12)}if(o.tube(Y,1.948,K,.026,.17,.011,"#b23921",6),a){for(let ne=0;ne<8;ne++){let oe=_e*ne/8,ce=q=>[Y+.156*Math.cos(q)*Math.sin(oe),2.247+.224*Math.sin(q),K+.156*Math.cos(q)*Math.cos(oe)];for(let q=0;q<7;q++)o.branch(ce(-1.17+q*.334),ce(-1.17+(q+1)*.334),.005,.005,"#9e5d30",4)}for(let ne of[-1,1])o.tube(Y,2.247+ne*.203,K,.116,.02,.116,p,8);o.tube(Y,1.801,K,.021,.187,.036,"#a03524",7),o.ell(Y,1.901,K,.036,.035,.036,p)}}else{h.tube(Y,2.247,K,.139,.352,.113,x,10),o.tube(Y,2.44,K,.21,.11,.053,p,8);for(let ne=0;ne<4;ne++){let oe=_e*ne/4;o.tube(Y+.126*Math.sin(oe),2.25,K+.126*Math.cos(oe),.012,.407,.013,g,5)}}d.push([Y,2.247,K,1.11])}let S=kd(e,i);S.position.z=-.61,r.add(S),n.anchors.sage=[0,1.344,-.59,.58],o.box(0,.003,.09,3.45,.019,2.84,m);for(let O=0;O<3;O++){let U=O*.052;for(let B of[-1,1])o.box(B*(1.63-U),.018,.09,.019,.009,2.74-U*2,p),o.box(0,.018,B*(1.335-U)+.09,3.27-U*2,.009,.019,p)}o.box(0,.438,.257,2.21,.079,1.08,g),o.box(0,.495,.257,2.25,.072,1.093,u),o.box(0,.463,.805,2.154,.009,.008,p),o.box(0,.537,.216,.425,.007,.992,l?"#426952":"#c6a265");for(let O of[-1,1]){for(let U of[-1,1]){let B=.94*O,Y=.256+.399*U;o.box(B,.207,Y,.11,.393,.114,u),o.box(B,.064,Y,.145,.087,.145,g),o.beam([B,.231,Y],[B-.2*O,.404,Y],.082,.052,u),o.box(B,.136,Y,.118,.025,.121,p)}o.box(O*.192,.541,.216,.011,.006,.992,"#ebd497")}let R=.595,L=.678,I=.174,H=[[.088,-.108],[.145,-.068],[.162,-.022],[.154,.032],[.127,.067],[.086,.088]];for(let O=1;O<H.length;O++){let[U,B]=H[O-1],[Y,K]=H[O];o.tube(R,L+(B+K)*.5,I,U,K-B+.001,Y,f,22)}o.tube(R,L-.108,I,.093,.051,.102,f,16),o.tube(R,L+.091,I,.089,.035,.101,p,18),o.tube(R,L+.12,I,.102,.023,.072,f,23),o.tube(R,L+.139,I,.073,.015,.03,f,23),o.ell(R,L+.16,I,.034,.032,.032,p),o.branch([R-.069,L-.013,I],[R-.212,L+.022,I],.059,.025,f,8),o.branch([R-.212,L+.022,I],[R-.248,L+.093,I],.026,.022,f,8);for(let O=0;O<14;O++){let U=B=>[R+.082+.153*Math.sin(B*mn/14),L+.088*Math.cos(B*mn/14),I];o.branch(U(O),U(O+1),.016,.016,f,7)}for(let O=0;O<24;O++){let U=_e*O/24;o.ell(R+.157*Math.cos(U),L+.003,I+.157*Math.sin(U),.008,.014,.008,s?x:p)}for(let O of[-1,1])for(let U=0;U<12;U++){let Y=.145+U*.053;o.ell(O*.157,.542,Y,.018,.0015,.007,p,[0,O*.76,0]),o.ell(O*.127,.542,Y,.018,.0015,.007,x,[0,-O*.76,0])}for(let O=0;O<8;O++){let U=O*_e/8;o.ell(.049*Math.cos(U),.543,.388+.049*Math.sin(U),.034,.002,.012,s?x:m,[0,-U,0])}o.ell(0,.543,.388,.014,.002,.014,u);let J=a?[[.273,.558],[-.287,.335]]:l?[[.361,.534],[-.348,.595]]:[[.34,.589],[-.397,.532]];for(let[O,U]of J){o.tube(O,.548,U,.113,.024,.127,f,18),o.tube(O,.604,U,.054,.096,.085,"#ede3b9",24),o.tube(O,.649,U,.087,.009,.087,p,24),o.tube(O,.654,U,.082,.003,.082,"#ad6230",24),h.ell(O-.026,.657,U-.035,.018,.001,.004,x);for(let B=0;B<12;B++){let Y=B*_e/12;o.ell(O+.074*Math.sin(Y),.62,U+.074*Math.cos(Y),.006,.01,.006,f)}}if(a){for(let U=0;U<12;U++){let B=_e*(U+.5)/12,Y=(K,ne)=>[R+.158*Math.sin(K),L+ne,I+.158*Math.cos(K)];for(let K of[-1,1])o.branch(Y(B,.031),Y(B+K*.134,.006),.002,.003,x,5),o.branch(Y(B+K*.134,.006),Y(B,-.033),.003,.002,x,5)}let O=Io(r,-.781,.627,.589,.208,.09,288,118,(U,B,Y)=>{U.fillStyle="#e4c796",U.fillRect(0,0,B,Y),U.strokeStyle="#8f7048",U.lineWidth=3,U.strokeRect(9,9,B-18,Y-18),U.textAlign="center",U.textBaseline="middle",U.font="bold 68px KaiTi,STKaiti,serif",U.fillStyle="#3f2917",U.fillText("\u822C\u82E5\u54C1",144,60)});O.rotation.x=-Math.PI*.5}l&&Id(n,o,t,i),s||Co(n,o,e,t,i),n.anchors.tea=[.427,.664,.34,.326];let G=l?-.773:-.712;Gd(o,G,.58,.499,.489,.078,.323,l?"#284e68":"#5b3937"),o.tube(G-.008,.64,.509,.026,.34,.026,"#dfc99e",10,[0,.04,mn/2]),o.tube(G-.008,.64,.509,.028,.045,.028,m,10,[0,.04,mn/2]),Zm(n,e,o,h);let te=o.mesh(r,new kt({vertexColors:!0,side:tt}),!0,!0);if(te.name="InnerHall",h.mesh(r,new st({vertexColors:!0,toneMapped:!1}),!1,!1),!n.soft){let O=[];for(let Y=0;Y<(i?22:48);Y++)O.push(0,0,0);let U=new Ye;U.setAttribute("position",new Te(O,3));let B=new En(U,new di({transparent:!0,color:"#ffe6b3",opacity:.06,size:.024,depthWrite:!1,blending:Qt}));if(B.frustumCulled=!1,n.incense=B,r.add(B),a&&!i){let Y=new Ye,K=new Float32Array(192);for(let oe=0;oe<64;oe++)K[oe*3]=oe/64;Y.setAttribute("position",new Ct(K,3));let ne=new En(Y,new Tt({transparent:!0,depthWrite:!1,blending:Qt,uniforms:{time:{value:0},scale:{value:1}},vertexShader:`uniform float time,scale;varying float lum;
        void main(){
          float h=fract(position.x+time*.22);
          float wav=sin(h*14.-time*1.1)+.56*cos(h*19.+time*.8);
          vec3 p=vec3(1.556+wav*.047*h,1.18+.72*h,-1.765+.036*h*sin(h*13.+time*.61));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(scale*(.027+.153*h)/max(.1,-mv.z),1.,42.);
          lum=sin(h*3.14159)*.12*(1.-h);
        }`,fragmentShader:"varying float lum;void main(){float a=length(gl_PointCoord-.5);gl_FragColor=vec4(.91,.95,1.,lum*(1.-smoothstep(.03,.5,a)));}"}));ne.name="TempleIncense",ne.frustumCulled=!1,n.wisp=ne,r.add(ne)}}}var Nr=new Set(["tea","room","object","sage","paper","letter"]),Jm=new Set(["path","door","air","trees","wall","stele","court",...Nr]),Hd=n=>Array.isArray(n)?n.slice(0,12).map(e=>Number.isInteger(e)&&e>=0&&e<=3?e:null):[],Wd=n=>Number.isInteger(n)&&n>=0&&n<=4?n:0,Ur=n=>Number.isFinite(n)?n:0;function qc(n){if(!n)return;let e=new Set,t=new Set,i=new Set;n.scene.traverse(r=>{r.geometry&&t.add(r.geometry),r.material&&e.add(r.material),r.material?.map&&i.add(r.material.map),r.shadow?.dispose()}),n.scene.clear();for(let r of t)r.dispose();for(let r of e)r.dispose();for(let r of i)r.dispose()}function Km(n,e){let t=[],i=[];for(let[a,l,c,o]of n.glows)t.push(a,l,c),i.push(o);if(!i.length)return;let r=new Ye;r.setAttribute("position",new Te(t,3)),r.setAttribute("scale",new Te(i,1));let s=new Tt({transparent:!0,depthWrite:!1,blending:Qt,uniforms:{power:{value:e?.6:.37},screenH:{value:600}},vertexShader:"attribute float scale;uniform float screenH;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.z+=min(scale*.21,-p.z*.23);gl_Position=projectionMatrix*p;gl_PointSize=clamp(scale*screenH/max(.01,-p.z),2.,480.);}",fragmentShader:"uniform float power;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.64,.19,power*pow(max(0.,1.-r),3.));}"});n.scene.add(new En(r,s)),n.glow=s}var Lo=class{constructor(e,{index:t=0,night:i=!1,soft:r=!1,eco:s=!1,trees:a=[]}={}){this.renderer=e,this.index=Wd(t),this.trees=Hd(a),this.eco=!!s,this.night=!!i,this.soft=!!r,this.camera=new At(46,1,.035,240),this.width=0,this.height=0,this.right=0,this.bottom=0,this.clock=0,this.last=0,this.yaw=0,this.pitch=0,this.distance=1,this.mode="path",this.action="",this.elapsed=0,this.verse=-1,this.conceal=!1,this.passage=-1,this.page=0,this.rebuild()}rebuild(){var t;if(!this.renderer)return;qc(this.space),this.space=null;let e={scene:new ns,trail:[],glows:[],anchors:{},soft:this.soft};try{Nr.has(this.mode)?Vd(e,this.index,this.night,this.eco):(Bd(e,this.index,this.trees,this.night,this.eco),(t=e.anchors).door??(t.door=[0,2.35,-6,2.45])),Km(e,this.night)}catch(i){throw qc(e),i}this.space=e,this.tween=null,this.shadow=!0,this.dirty=!0,this.action="",this.mode==="wall"&&(Vc(e,!0),bo(e,this.verse,this.conceal)),this.mode==="stele"&&Ao(e,this.passage,this.conceal),this.mode==="letter"&&Ro(e,this.passage,this.conceal),e.paper&&Wc(e,this.page),this.updateCamera()}setSite(e,t=this.trees){let i=Wd(e),r=Hd(t);i===this.index&&String(r)===String(this.trees)&&r.length===this.trees.length||(this.index=i,this.trees=r,this.mode="path",this.page=0,this.passage=-1,this.verse=-1,this.conceal=!1,this.yaw=this.pitch=0,this.distance=1,this.rebuild())}setNight(e){!!e!==this.night&&(this.night=!!e,this.rebuild())}view(e){if(!this.space||!Jm.has(e)||["wall","court"].includes(e)&&this.index!==0||(e==="stele"||e==="letter")&&this.index!==1||e==="paper"&&this.index<2)return;let t=Nr.has(e)!==Nr.has(this.mode),i=this.current;this.mode=e,this.tween=null,this.yaw=this.pitch=0,this.distance=1,t?this.rebuild():!this.soft&&i&&!["trees","wall","stele","paper","letter","court"].includes(e)&&this.last?(this.tween={at:this.clock,from:i},this.dirty=!0):(this.updateCamera(),this.dirty=!0),e==="wall"&&Vc(this.space,!0),bo(this.space,e==="wall"?this.verse:-1,this.conceal),Ao(this.space,e==="stele"?Math.max(0,this.passage):-1,this.conceal),e==="letter"&&Ro(this.space,this.passage,this.conceal)}selectPassage(e,t=!1){this.passage=Number.isInteger(e)&&e>=0&&e<7?e:-1,this.conceal=!!t,this.mode==="stele"&&(Ao(this.space,this.passage,this.conceal),this.dirty=!0),this.mode==="letter"&&(Ro(this.space,this.passage,this.conceal),this.dirty=!0)}showPage(e){!Number.isInteger(e)||e<0||e>2||(this.page=e,Wc(this.space,e),this.dirty=!0)}selectVerse(e,t=!1){this.verse=Number.isInteger(e)&&e>=0&&e<30?e:-1,this.conceal=!!t,this.mode==="wall"&&(bo(this.space,this.verse,this.conceal),this.dirty=!0)}inset(e=0,t=0){let i=Math.max(0,Ur(e)),r=Math.max(0,Ur(t));this.right===i&&this.bottom===r||(this.right=i,this.bottom=r,this.dirty=!0,this.updateCamera())}drag(e,t){if(!this.space)return;this.tween=null;let i=Nr.has(this.mode),r=this.mode==="trees"?.27:["wall","stele","paper","letter"].includes(this.mode)?.215:i?.87:.69;this.yaw=jt(this.yaw-.005*Ur(e),-r,r);let s=this.mode==="wall"||this.mode==="stele"||this.mode==="paper"||this.mode==="letter";this.pitch=jt(this.pitch+.004*Ur(t),s?-.04:i?-.22:-.18,s?.2:i?.37:.41),this.dirty=!0,this.updateCamera()}zoom(e){let t=this.mode==="trees",i=this.mode==="wall"||this.mode==="stele";this.distance=jt(this.distance*Math.exp(jt(Ur(e)*83e-5,-.26,.26)),t?.94:i?.45:.73,i?1.08:t?1.25:1.38),this.tween=null,this.dirty=!0,this.updateCamera()}updateCamera(){if(!this.space)return;let e=this.renderer.domElement,t=this.width=Math.max(1,e.clientWidth||e.width),i=this.height=Math.max(1,e.clientHeight||e.height),r=Math.max(t*.25,t-this.right),s=Math.max(i*.22,i-this.bottom),a=r/s,l=this.camera,c=Nr.has(this.mode),o=this.mode==="trees",h=c?jt(1.03/a,1,1.61):jt(1.1/a,1,1.43),d={path:[0,2.95,-6.72,25.67*h,-.062,.018,46],door:[0,3,-6.5,10.2*h,0,-.046,46],air:this.index===0?[0,1.2,-4.21,34.8*h,.074,.74,46]:[0,0,-1.91,28*h,.298,.64,46],trees:[0,0,6.28,49*h,0,1.238,46],court:[-9.96,1.44,-4.65,6.25,1.101,.209,58],wall:[In.x,In.y,In.z,5.08,In.yaw,.02,2*Math.atan(Math.max(4.31,7.18/a)/9.7)*180/Math.PI],stele:[Ln.x,Ln.y,Ln.z,4.946,Ln.yaw,.026,2*Math.atan(Math.max(4.31,5.39/a)/9.52)*180/Math.PI],paper:[Rs.x,Rs.y,Rs.z,.576,0,1.429,2*Math.atan(Math.max(.469,.545/a)/1.152)*180/Math.PI],letter:[Ps.x-.034,Ps.y,Ps.z,.62,0,1.467,2*Math.atan(Math.max(.548,.697/a)/1.24)*180/Math.PI],room:[0,1.182,-.423,3.15,0,.068,40],tea:[.315,.693,.234,1.45,.37,.534,41],sage:[0,1.447,-.534,1.71,-.063,.074,42],object:[-.622,this.index===3?.815:.778,.034,1.23,-.387,.473,42]};if(this.index===4){let A=jt(1.24/a,1,1.42);d.path=[0,3.98,-6.7,27.58*h,-.077,-.019,46],d.door=[0,4.77,-6.76,14.24*h,.112,-.118,46],d.air=[0,1.4,-4.85,31.3*h,.42,.697,46],d.room=[0,1.236,-.61,3.758*A,-.035,.087,45],d.sage=[-.015,.873,.084,2.361*A,-.041,.237,43],d.object=[-.702,.984,-.042,1.245*A,-.138,.134,41],d.tea=[.538,.681,.293,1.155*A,.334,.479,43]}let u=d[this.mode];if(u[3]*=this.distance,u[4]+=this.yaw,u[5]=jt(u[5]+this.pitch,-.21,1.52),c&&this.mode!=="paper"&&this.mode!=="letter"&&(u[6]+=Math.min(17,(h-1)*27)),this.mode==="stele"&&this.passage>=0&&this.distance<.99){let A=(2.82-this.passage)*.478*(1-this.distance)*1.92;u[0]+=A*Math.cos(Ln.yaw),u[2]-=A*Math.sin(Ln.yaw)}if(this.mode==="wall"&&this.verse>=0&&this.distance<.99){let A=In.w*(14.5-this.verse)/34*(1-this.distance)*1.04;u[0]+=A*Math.cos(In.yaw),u[2]-=A*Math.sin(In.yaw)}if(this.tween){let A=gi(0,c?.91:1.48,this.clock-this.tween.at);u=u.map((S,R)=>xt(this.tween.from[R],S,A)),A>=1&&(this.tween=null)}this.current=u;let[p,f,v,m,g,x,y]=u,M=m*Math.cos(x);l.position.set(p+Math.sin(g)*M,Math.max(.72,f+m*Math.sin(x)),v+Math.cos(g)*M),c&&(l.position.x=jt(l.position.x,-2.91,2.91)),l.lookAt(p,f,v),l.fov=y,l.setViewOffset(r,s,0,0,t,i),l.updateMatrixWorld(),c||(this.space.scene.fog.density=o?.01:this.night?.02:.0165),this.space.glow&&(this.space.glow.uniforms.screenH.value=e.height*s/i),this.space.wisp&&(this.space.wisp.material.uniforms.scale.value=e.height*s/i)}project(e,t,i){let r=new D(e,t,i).project(this.camera);return{x:r.x*.5+.5,y:.5-r.y*.5,visible:r.z>-1&&r.z<1&&Math.abs(r.x)<1&&Math.abs(r.y)<1}}treePins(){if(!this.space?.trail.length)return[];let e=this.space.trail.slice(0,this.trees.length).map(({x:t,y:i,z:r,index:s})=>({index:s,...this.project(t,i,r)}));if(this.mode==="trees"){let t=this.height-this.bottom,i=Math.min(66,t*.225),r=Math.min(34,(t-2*i)/5)/this.height,s=[1/0,1/0];for(let a of e){let l=i/this.height+(5-Math.floor(a.index/2))*r,c=Math.min((t-i)/this.height,s[a.index%2]-r);a.y=jt(a.y,l,c),s[a.index%2]=a.y,a.visible=a.visible&&a.y>0}}return e}pick(e,t){if(!this.space||!Number.isFinite(e)||!Number.isFinite(t))return null;if(this.mode==="trees"){let a=this.treePins(),l=23,c=null;for(let o of a){let h=Math.hypot((o.x-e)*this.width,(o.y-t)*this.height);o.visible&&h<l&&(l=h,c=o.index)}return c}let i=new vs;i.setFromCamera(new ue(2*e-1,1-2*t),this.camera);let r=Ld(this.space,i,this.mode);if(r)return r;let s=vd(this.space,i,this.mode==="wall");if(s)return s;for(let a of["object","tea","sage","door","court"]){let l=this.space.anchors[a];if(!l)continue;let[c,o,h,d]=l;if(i.ray.intersectsSphere(new Jt(new D(c,o,h),d)))return a}return null}touch(e){!this.space?.object||!["tea","object"].includes(e)||(this.space.object.position.copy(this.space.objectBase),this.space.object.rotation.set(0,0,0),this.shadow=!0,this.elapsed=0,this.action=e,this.dirty=!0)}ambient(e){let t=this.space,i=this.clock;if(this.soft){this.action="";return}if(t.water&&(t.water.material.uniforms.time.value=i,t.specks.position.set(.31*Math.sin(.38*i),.19*Math.cos(.67*i),0)),t.incense){t.wisp&&(t.wisp.material.uniforms.time.value=i);let r=t.incense.geometry.attributes.position,s=this.action==="tea"?Math.sin(Math.min(1,this.elapsed/3)*Math.PI):0;for(let a=0;a<r.count;a++){let l=(i*.39+a/r.count)%1;r.setXYZ(a,.275+.042*Math.sin(l*6+.42*i)+.017*Math.cos(a*2.21),.668+l*(.227+s*.163),.55+.024*Math.sin(l*4+a))}r.needsUpdate=!0,t.incense.material.opacity=.068+.13*s}if(this.action)if(this.elapsed+=e,this.action==="object"){let r=t.object,s=Math.min(1,this.elapsed/1.54),a=Math.sin(Math.PI*s);r.position.copy(t.objectBase),r.rotation.set(0,0,0),this.index===0&&(r.rotation.z=-.33*a*Math.sin(s*Math.PI*3)),this.index===1&&(r.position.x+=.054*a*Math.sin(s*_e),r.position.z+=.043*a*Math.cos(s*_e)),this.index===2&&(r.rotation.x=_e*s),this.index===3&&(r.rotation.y=a*.77),this.index===4&&(r.rotation.z=-_e*gi(0,1,s)),this.shadow=!this.eco,s>=1&&(r.position.copy(t.objectBase),r.rotation.set(0,0,0),this.action="")}else this.elapsed>=3&&(this.action="")}tick(e){if(!this.space)return;let t=this.renderer,i=t.domElement,r=Ur(e);if((this.width!==(i.clientWidth||i.width)||this.height!==(i.clientHeight||i.height))&&(this.dirty=!0),!this.dirty&&!this.tween&&(this.soft||this.last&&r>=this.last&&r-this.last<1e3/(this.eco?21:32)-1))return;let s=this.last?jt((r-this.last)/1e3,0,.075):0;this.last=r,this.clock+=s,(this.dirty||this.tween)&&this.updateCamera(),this.ambient(s);let a=t.shadowMap.needsUpdate;try{t.shadowMap.needsUpdate=this.shadow&&!this.eco,t.render(this.space.scene,this.camera),this.shadow=!1,this.dirty=!1}finally{t.shadowMap.needsUpdate=a}}dispose(){qc(this.space),this.space=null,this.tween=null,this.renderer=null,this.trees=[]}};var jd=Object.freeze(["When speech and mind are both clear, the sun shines in an open sky.","I teach seeing one\u2019s own nature, to dispel mistaken teachings.","The Dharma itself is neither sudden nor gradual. Awakening can be swift or slow.","The way of seeing one\u2019s nature is hard to grasp while confused.","Explanations take many forms. What accords with the truth comes back to one.","In the dark house of affliction, keep the sun of wisdom shining.","A mistaken view brings trouble. A clear view dispels it.","Release your hold on both right and wrong, and clarity remains.","Awakening belongs to our own nature. To grasp a thought is to go astray.","Even amid delusion the mind can be clear. Right seeing frees it of the three obstacles.","Practising the Way in this world need not hinder anything you do.","Seeing your own mistakes again and again brings you into accord with the Way.","Each kind of being has its own path. They need not trouble one another.","Leave the Way to seek it elsewhere and a lifetime can pass without finding it.","A lifetime of restless striving ends in regret.","To see the true Way, act rightly. That very conduct is the Way.","Without the Way in your heart, you walk in darkness and do not see it.","One who truly practises does not dwell on the faults of the world.","In fixing on another\u2019s faults, you have already strayed.","Another\u2019s fault need not be mine. I have my own faults to see.","Let go of the impulse to condemn, and the knot of affliction loosens.","When neither hatred nor attachment troubles you, stretch out your legs and rest.","To help others change, find a way that meets their needs.","Help them put doubts to rest, and their own nature comes to light.","The Buddha\u2019s teaching lives in this world. Awakening takes place here.","Seeking awakening outside the world is like looking for horns on a rabbit.","Right seeing is called going beyond the world. Mistaken views bind us to it.","Let both views go, and the nature of awakening stands clear.","This verse teaches sudden awakening. It is also called the great vessel of the Dharma.","In confusion one may listen for aeons. Awakening takes only an instant."]);function Xd(n,e){let t=e?"en-us":"zh-cn",i=t.slice(0,2),r=a=>String(a.lang||"").toLowerCase().replaceAll("_","-"),s=n.filter(a=>a.localService===!0);return s.find(a=>r(a)===t)||s.find(a=>r(a)===i||r(a).startsWith(i+"-"))}function $m(n,{en:e,soft:t,trees:i,visited:r,tokens:s,choose:a,exit:l,toast:c,speak:o,stop:h}){let d=()=>{h();try{window.speechSynthesis?.cancel()}catch{}},u=(w,P)=>e?P:w,p=u(["\u60E0\u80FD","\u738B\u9633\u660E","\u65AF\u5BBE\u8BFA\u838E","\u7F57\u7D20"],["Huineng","Wang","Spinoza","Russell"]),f=u(["\u677E\u6708\u7985\u9662","\u7AF9\u5F71\u4E66\u658B","\u78E8\u955C\u5C0F\u5C4B","\u6D77\u5D16\u4E66\u623F"],["Moonpine Temple","Bamboo Studio","Lens Workshop","Cliffside Study"]),v=u(["\u65E0\u76F8\u9882\u7985\u58C1","\u7AF9\u6797\u77F3\u523B","\u6848\u5934\u7A3F\u7EB8","\u6848\u5934\u7A3F\u7EB8"],["Verse wall","Inscription","Manuscript","Manuscript"]),m=(w,P,V="",T="")=>{let _=document.createElement(P);return _.className=V,_.textContent=T,w.append(_),_},g=(w,P,V,T="")=>{let _=m(w,"button",T,P);return _.onclick=V,_},x=m(n,"div","glass bar");g(x,u("\u2039 \u8FD4\u56DE","\u2039 Back"),l);let y=m(x,"span");y.hidden=!0;let M=m(n,"canvas"),A=m(n,"div","scroll"),S=new yo({canvas:M,antialias:!1,powerPreference:"low-power",alpha:!1});S.setPixelRatio(Math.min(1.35,devicePixelRatio||1)),S.setSize(M.clientWidth||380,M.clientHeight||370,!1);let R=0,L="path",I=!1,H=0,J=0,G=!1,te=0,O=null,U=null,B=!1,Y=u("\u6848\u5934\u4E66\u4FE1","Letter"),K=()=>i.slice(-12),ne=new Lo(S,{index:0,night:I,soft:t,eco:!0,trees:K()}),oe=g(x,u("\u6708\u8272","Night"),()=>{I=!I,ne.setNight(I),oe.textContent=I?u("\u6668\u5149","Day"):u("\u6708\u8272","Night")});function ce(w){d(),L=w,ne.view(L),["paper","wall","stele","letter"].includes(L)&&(H=R===1?J:0,G=!1),Z()}let q=()=>r.includes(R);function W(){!q()&&!a(R)||ce("room")}function Z(){if(A.replaceChildren(),["wall","paper","stele","letter"].includes(L)){let P=L==="paper"||L==="letter"?"room":"path";R===1&&(J=H);let V=m(A,"div","bar");g(V,u("\u2039 \u56DE\u5230\u5C45\u6240","\u2039 Return"),()=>ce(P),"plain");let T=R===0?zc:R===1?xi:Pr[R].map(E=>e?E.en:E.zh),_=R===0?e?"Platform Sutra \xB7 Praj\xF1\u0101":fd:R===1?e?"Reply to Lu Yuanjing":_d:Pr[R][H][e?"sourceEn":"source"];m(V,"small","",(L==="letter"?Y:v[R])+"  "+(H+1)+" / "+T.length),R===0?ne.selectVerse(H,G):R===1?ne.selectPassage(H,G):ne.showPage(H),m(A,"div","reading",G?"\u2022\u2022\u2022\u2022\u2022\u3000\u2022\u2022\u2022\u2022\u2022":R===0?T[H].replace("\uFF0C",`\uFF0C
`):T[H]),!G&&e&&R<2&&m(A,"p","dim",R===0?jd[H]:yd[H]),m(A,"small","",_);let b=E=>{H=(H+E+T.length)%T.length,d(),Z()},C=m(A,"div","row gap");g(C,"\u2039",()=>b(-1)),R<2&&g(C,G?u("\u63ED\u6653","Reveal"):u("\u80CC\u8BF5","Hide"),()=>{G=!G,Z()}),g(C,u("\u6717\u8BFB","Listen"),()=>{let E=R>1&&!!e;if(!o(T[H],E)){try{let z=window.speechSynthesis,F=Xd(z?.getVoices()||[],E);if(F){let k=new SpeechSynthesisUtterance(T[H]);k.voice=F,k.lang=F.lang,z.cancel(),z.speak(k);return}}catch{}c(u("\u6682\u65E0\u5BF9\u5E94\u7684\u672C\u673A\u97F3\u8272\uFF0C\u53EF\u7A0D\u540E\u91CD\u8BD5\u6216\u5B89\u88C5\u7CFB\u7EDF\u8BED\u97F3\u3002","No local voice yet. Try later or install a voice."))}}),g(C,"\u203A",()=>b(1))}else{let P=m(A,"div","pills tight");p.forEach((b,C)=>g(P,b,()=>{C!==R&&(R=C,ne.setSite(C,K()),ce("path"))}).setAttribute("aria-pressed",String(C===R)));let V=m(A,"div","bar");m(V,"h2","",f[R]),m(V,"small","",s()+u(" \u679A\u6728\u7B7E"," tokens"));let T=m(A,"div","row gap");if(["room","tea","sage","object"].includes(L)){for(let[b,C]of[["path",u("\u6797\u5F84","Trail")],["sage",u("\u8FD1\u770B","Portrait")],["tea",u("\u8336\u5E2D","Tea")],["object",u("\u5668\u7269","Object")]])g(T,C,()=>{ce(b),(b==="tea"||b==="object")&&ne.touch(b)});g(A,R===1?Y:v[R],()=>ce(["wall","letter","paper","paper"][R]),"primary wide gap")}else{R===0&&g(T,u("\u5165\u897F\u9662","Court"),()=>ce("court")),R<2&&g(T,v[R],()=>ce(R===0?"wall":"stele")),g(T,u("\u4FEF\u77B0","Above"),()=>ce("air")),L!=="path"&&g(T,u("\u6797\u5F84","Trail"),()=>ce("path"));let b=g(A,q()?u("\u8FDB\u5C4B\u62DC\u8BBF","Visit"):s()?u("\u7528\u4E00\u679A\u6728\u7B7E\u5F00\u8DEF","Use one token"):u("\u7D2F\u8BA1 12\u300136\u300172\u3001120 \u68F5\u5404\u5F97\u4E00\u7B7E","Tokens at 12, 36, 72 and 120 trees"),W,"primary wide gap");b.disabled=!q()&&s()<=0}}A.scrollTop=0}M.onpointerdown=w=>{M.setPointerCapture(w.pointerId),U=[w.clientX,w.clientY,0]},M.onpointermove=w=>{if(!U)return;let P=w.clientX-U[0],V=w.clientY-U[1];U=[w.clientX,w.clientY,U[2]+Math.abs(P)+Math.abs(V)],U[2]>5&&ne.drag(P,V)},M.onpointercancel=()=>U=null,M.onpointerup=w=>{if(U&&U[2]<6){let P=M.getBoundingClientRect(),V=ne.pick((w.clientX-P.left)/P.width,(w.clientY-P.top)/P.height);V==="letter"&&q()?L==="letter"?(d(),H=(H+1)%xi.length,Z()):ce("letter"):["wall","stele","court"].includes(V)||V==="paper"&&q()?ce(V):V==="door"?q()?W():c(u("\u8BF7\u5148\u7528\u6728\u7B7E\u5F00\u8DEF","Unlock with a token first")):V==="object"||V==="tea"?ne.touch(V):typeof V=="string"&&/^(joy|verse):\d+$/.test(V)&&(H=Number(V.split(":")[1]),Z())}U=null},M.onwheel=w=>ne.zoom(w.deltaY);function $(){!B&&M.clientWidth&&M.clientHeight&&(S.setSize(M.clientWidth,M.clientHeight,!1),ne.dirty=!0)}let ae=new ResizeObserver($);ae.observe(M);function pe(w){if(!B)try{!document.hidden&&w-te>=42&&(ne.tick(w),te=w),O=requestAnimationFrame(pe)}catch{l(),c(u("\u7ED8\u5236\u5DF2\u4E2D\u6B62\uFF0C\u53EF\u7EE7\u7EED\u4E8C\u7EF4\u8BA1\u65F6\u3002","The forest view closed. Your timer is still running."))}}return Z(),O=requestAnimationFrame(pe),{time(w){y.hidden=!w,y.textContent=w},dispose(){B=!0,cancelAnimationFrame(O),ae.disconnect(),d(),ne.dispose(),S.dispose(),S.forceContextLoss()}}}return rp(Qm);})();
