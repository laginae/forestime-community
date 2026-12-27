var ForestRetreat=(()=>{var uo=Object.defineProperty;var ud=Object.getOwnPropertyDescriptor;var dd=Object.getOwnPropertyNames;var pd=Object.prototype.hasOwnProperty;var fd=(i,e)=>{for(var t in e)uo(i,t,{get:e[t],enumerable:!0})},md=(i,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let r of dd(e))!pd.call(i,r)&&r!==t&&uo(i,r,{get:()=>e[r],enumerable:!(n=ud(e,r))||n.enumerable});return i};var gd=i=>md(uo({},"__esModule",{value:!0}),i);var qf={};fd(qf,{start:()=>Xf});/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var nh=0,Qo=1,ih=2;var el=1,rh=2,gn=3,gi=0,Pt=1,rt=2,Jn=0,vi=1,Vt=2,tl=3,nl=4,sh=5,er=100,ah=101,oh=102,lh=103,ch=104,hh=200,uh=201,dh=202,ph=203,fh=204,mh=205,gh=206,vh=207,_h=208,xh=209,yh=210,Mh=211,bh=212,Sh=213,Th=214,Ea=0,Aa=1,Ca=2,Zr=3,Ra=4,Pa=5,Ia=6,La=7,wh=0,Eh=1,Ah=2,Un=0,Ch=1,Rh=2,Ph=3,Ih=4,Lh=5,Dh=6,Uh=7;var il=300,tr=301,_i=302,Da=303,Ua=304,Jr=306,zs=1e3,Vi=1001,ks=1002,hn=1003,Nh=1004;var Kr=1005;var un=1006,Na=1007;var xi=1008;var vn=1009,rl=1010,sl=1011,nr=1012,Fa=1013,yi=1014,_n=1015,ir=1016,Oa=1017,Ba=1018,rr=1020,al=35902,ol=35899,Fh=1021,Oh=1022,tn=1023,$r=1026,Qr=1027,ll=1028,za=1029,Bh=1030,cl=1031;var hl=1033,ka=33776,Ga=33777,Va=33778,Ha=33779,ul=35840,dl=35841,pl=35842,fl=35843,ml=36196,gl=37492,vl=37496,_l=37808,xl=37809,yl=37810,Ml=37811,bl=37812,Sl=37813,Tl=37814,wl=37815,El=37816,Al=37817,Cl=37818,Rl=37819,Pl=37820,Il=37821,Ll=36492,Dl=36494,Ul=36495,Nl=36283,Fl=36284,Ol=36285,Bl=36286;var Sr=2300,Gs=2301,Os=2302,Go=2400,Vo=2401,Ho=2402;var zh=3201;var kh=0,Gh=1,Mi="",nt="srgb",hi="srgb-linear",Tr="linear",Ye="srgb";var ci=7680;var Vh=512,Hh=513,Wh=514,zl=515,jh=516,Xh=517,qh=518,Yh=519,Wo=35044;var kl="300 es",In=2e3,wr=2001;var Ln=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let s=r.indexOf(t);s!==-1&&r.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let r=n.slice(0);for(let s=0,o=r.length;s<o;s++)r[s].call(this,e);e.target=null}}},bt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Bs=Math.PI/180,Vs=180/Math.PI;function sr(){let i=4294967295*Math.random()|0,e=4294967295*Math.random()|0,t=4294967295*Math.random()|0,n=4294967295*Math.random()|0;return(bt[255&i]+bt[i>>8&255]+bt[i>>16&255]+bt[i>>24&255]+"-"+bt[255&e]+bt[e>>8&255]+"-"+bt[e>>16&15|64]+bt[e>>24&255]+"-"+bt[63&t|128]+bt[t>>8&255]+"-"+bt[t>>16&255]+bt[t>>24&255]+bt[255&n]+bt[n>>8&255]+bt[n>>16&255]+bt[n>>24&255]).toLowerCase()}function Ge(i,e,t){return Math.max(e,Math.min(t,i))}function vd(i,e){return(i%e+e)%e}function po(i,e,t){return(1-t)*i+t*e}function mr(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("Invalid component type.")}}function Lt(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return Math.round(4294967295*i);case Uint16Array:return Math.round(65535*i);case Uint8Array:return Math.round(255*i);case Int32Array:return Math.round(2147483647*i);case Int16Array:return Math.round(32767*i);case Int8Array:return Math.round(127*i);default:throw new Error("Invalid component type.")}}var ue=class i{constructor(e=0,t=0){i.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Ge(this.x,e.x,t.x),this.y=Ge(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=Ge(this.x,e,t),this.y=Ge(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Ge(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Ge(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),s=this.x-e.x,o=this.y-e.y;return this.x=s*n-o*r+e.x,this.y=s*r+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},wt=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,s,o,l){let c=n[r+0],a=n[r+1],h=n[r+2],d=n[r+3],u=s[o+0],p=s[o+1],m=s[o+2],v=s[o+3];if(l===0)return e[t+0]=c,e[t+1]=a,e[t+2]=h,void(e[t+3]=d);if(l===1)return e[t+0]=u,e[t+1]=p,e[t+2]=m,void(e[t+3]=v);if(d!==v||c!==u||a!==p||h!==m){let f=1-l,g=c*u+a*p+h*m+d*v,x=g>=0?1:-1,y=1-g*g;if(y>Number.EPSILON){let R=Math.sqrt(y),M=Math.atan2(R,g*x);f=Math.sin(f*M)/R,l=Math.sin(l*M)/R}let S=l*x;if(c=c*f+u*S,a=a*f+p*S,h=h*f+m*S,d=d*f+v*S,f===1-l){let R=1/Math.sqrt(c*c+a*a+h*h+d*d);c*=R,a*=R,h*=R,d*=R}}e[t]=c,e[t+1]=a,e[t+2]=h,e[t+3]=d}static multiplyQuaternionsFlat(e,t,n,r,s,o){let l=n[r],c=n[r+1],a=n[r+2],h=n[r+3],d=s[o],u=s[o+1],p=s[o+2],m=s[o+3];return e[t]=l*m+h*d+c*p-a*u,e[t+1]=c*m+h*u+a*d-l*p,e[t+2]=a*m+h*p+l*u-c*d,e[t+3]=h*m-l*d-c*u-a*p,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,s=e._z,o=e._order,l=Math.cos,c=Math.sin,a=l(n/2),h=l(r/2),d=l(s/2),u=c(n/2),p=c(r/2),m=c(s/2);switch(o){case"XYZ":this._x=u*h*d+a*p*m,this._y=a*p*d-u*h*m,this._z=a*h*m+u*p*d,this._w=a*h*d-u*p*m;break;case"YXZ":this._x=u*h*d+a*p*m,this._y=a*p*d-u*h*m,this._z=a*h*m-u*p*d,this._w=a*h*d+u*p*m;break;case"ZXY":this._x=u*h*d-a*p*m,this._y=a*p*d+u*h*m,this._z=a*h*m+u*p*d,this._w=a*h*d-u*p*m;break;case"ZYX":this._x=u*h*d-a*p*m,this._y=a*p*d+u*h*m,this._z=a*h*m-u*p*d,this._w=a*h*d+u*p*m;break;case"YZX":this._x=u*h*d+a*p*m,this._y=a*p*d+u*h*m,this._z=a*h*m-u*p*d,this._w=a*h*d-u*p*m;break;case"XZY":this._x=u*h*d-a*p*m,this._y=a*p*d-u*h*m,this._z=a*h*m+u*p*d,this._w=a*h*d+u*p*m;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],s=t[8],o=t[1],l=t[5],c=t[9],a=t[2],h=t[6],d=t[10],u=n+l+d;if(u>0){let p=.5/Math.sqrt(u+1);this._w=.25/p,this._x=(h-c)*p,this._y=(s-a)*p,this._z=(o-r)*p}else if(n>l&&n>d){let p=2*Math.sqrt(1+n-l-d);this._w=(h-c)/p,this._x=.25*p,this._y=(r+o)/p,this._z=(s+a)/p}else if(l>d){let p=2*Math.sqrt(1+l-n-d);this._w=(s-a)/p,this._x=(r+o)/p,this._y=.25*p,this._z=(c+h)/p}else{let p=2*Math.sqrt(1+d-n-l);this._w=(o-r)/p,this._x=(s+a)/p,this._y=(c+h)/p,this._z=.25*p}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Ge(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,s=e._z,o=e._w,l=t._x,c=t._y,a=t._z,h=t._w;return this._x=n*h+o*l+r*a-s*c,this._y=r*h+o*c+s*l-n*a,this._z=s*h+o*a+n*c-r*l,this._w=o*h-n*l-r*c-s*a,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let n=this._x,r=this._y,s=this._z,o=this._w,l=o*e._w+n*e._x+r*e._y+s*e._z;if(l<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,l=-l):this.copy(e),l>=1)return this._w=o,this._x=n,this._y=r,this._z=s,this;let c=1-l*l;if(c<=Number.EPSILON){let p=1-t;return this._w=p*o+t*this._w,this._x=p*n+t*this._x,this._y=p*r+t*this._y,this._z=p*s+t*this._z,this.normalize(),this}let a=Math.sqrt(c),h=Math.atan2(a,l),d=Math.sin((1-t)*h)/a,u=Math.sin(t*h)/a;return this._w=o*d+this._w*u,this._x=n*d+this._x*u,this._y=r*d+this._y*u,this._z=s*d+this._z*u,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},U=class i{constructor(e=0,t=0,n=0){i.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Ac.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Ac.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6]*r,this.y=s[1]*t+s[4]*n+s[7]*r,this.z=s[2]*t+s[5]*n+s[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,s=e.elements,o=1/(s[3]*t+s[7]*n+s[11]*r+s[15]);return this.x=(s[0]*t+s[4]*n+s[8]*r+s[12])*o,this.y=(s[1]*t+s[5]*n+s[9]*r+s[13])*o,this.z=(s[2]*t+s[6]*n+s[10]*r+s[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,s=e.x,o=e.y,l=e.z,c=e.w,a=2*(o*r-l*n),h=2*(l*t-s*r),d=2*(s*n-o*t);return this.x=t+c*a+o*d-l*h,this.y=n+c*h+l*a-s*d,this.z=r+c*d+s*h-o*a,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[4]*n+s[8]*r,this.y=s[1]*t+s[5]*n+s[9]*r,this.z=s[2]*t+s[6]*n+s[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Ge(this.x,e.x,t.x),this.y=Ge(this.y,e.y,t.y),this.z=Ge(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=Ge(this.x,e,t),this.y=Ge(this.y,e,t),this.z=Ge(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Ge(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,s=e.z,o=t.x,l=t.y,c=t.z;return this.x=r*c-s*l,this.y=s*o-n*c,this.z=n*l-r*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return fo.copy(this).projectOnVector(e),this.sub(fo)}reflect(e){return this.sub(fo.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Ge(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,4*t)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,3*t)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=2*Math.random()-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},fo=new U,Ac=new wt,Fe=class i{constructor(e,t,n,r,s,o,l,c,a){i.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,s,o,l,c,a)}set(e,t,n,r,s,o,l,c,a){let h=this.elements;return h[0]=e,h[1]=r,h[2]=l,h[3]=t,h[4]=s,h[5]=c,h[6]=n,h[7]=o,h[8]=a,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,s=this.elements,o=n[0],l=n[3],c=n[6],a=n[1],h=n[4],d=n[7],u=n[2],p=n[5],m=n[8],v=r[0],f=r[3],g=r[6],x=r[1],y=r[4],S=r[7],R=r[2],M=r[5],I=r[8];return s[0]=o*v+l*x+c*R,s[3]=o*f+l*y+c*M,s[6]=o*g+l*S+c*I,s[1]=a*v+h*x+d*R,s[4]=a*f+h*y+d*M,s[7]=a*g+h*S+d*I,s[2]=u*v+p*x+m*R,s[5]=u*f+p*y+m*M,s[8]=u*g+p*S+m*I,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],l=e[5],c=e[6],a=e[7],h=e[8];return t*o*h-t*l*a-n*s*h+n*l*c+r*s*a-r*o*c}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],l=e[5],c=e[6],a=e[7],h=e[8],d=h*o-l*a,u=l*c-h*s,p=a*s-o*c,m=t*d+n*u+r*p;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/m;return e[0]=d*v,e[1]=(r*a-h*n)*v,e[2]=(l*n-r*o)*v,e[3]=u*v,e[4]=(h*t-r*c)*v,e[5]=(r*s-l*t)*v,e[6]=p*v,e[7]=(n*c-a*t)*v,e[8]=(o*t-n*s)*v,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,s,o,l){let c=Math.cos(s),a=Math.sin(s);return this.set(n*c,n*a,-n*(c*o+a*l)+o+e,-r*a,r*c,-r*(-a*o+c*l)+l+t,0,0,1),this}scale(e,t){return this.premultiply(mo.makeScale(e,t)),this}rotate(e){return this.premultiply(mo.makeRotation(-e)),this}translate(e,t){return this.premultiply(mo.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let r=0;r<9;r++)if(t[r]!==n[r])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},mo=new Fe;function Gl(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function Er(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Zh(){let i=Er("canvas");return i.style.display="block",i}var Cc={};function Hi(i){i in Cc||(Cc[i]=!0,console.warn(i))}function Jh(i,e,t){return new Promise(function(n,r){setTimeout(function s(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:r();break;case i.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:n()}},t)})}var Rc=new Fe().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Pc=new Fe().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function _d(){let i={enabled:!0,workingColorSpace:hi,spaces:{},convert:function(r,s,o){return this.enabled!==!1&&s!==o&&s&&o&&(this.spaces[s].transfer===Ye&&(r.r=Pn(r.r),r.g=Pn(r.g),r.b=Pn(r.b)),this.spaces[s].primaries!==this.spaces[o].primaries&&(r.applyMatrix3(this.spaces[s].toXYZ),r.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===Ye&&(r.r=Gi(r.r),r.g=Gi(r.g),r.b=Gi(r.b))),r},workingToColorSpace:function(r,s){return this.convert(r,this.workingColorSpace,s)},colorSpaceToWorking:function(r,s){return this.convert(r,s,this.workingColorSpace)},getPrimaries:function(r){return this.spaces[r].primaries},getTransfer:function(r){return r===""?Tr:this.spaces[r].transfer},getToneMappingMode:function(r){return this.spaces[r].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(r,s=this.workingColorSpace){return r.fromArray(this.spaces[s].luminanceCoefficients)},define:function(r){Object.assign(this.spaces,r)},_getMatrix:function(r,s,o){return r.copy(this.spaces[s].toXYZ).multiply(this.spaces[o].fromXYZ)},_getDrawingBufferColorSpace:function(r){return this.spaces[r].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(r=this.workingColorSpace){return this.spaces[r].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(r,s){return Hi("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),i.workingToColorSpace(r,s)},toWorkingColorSpace:function(r,s){return Hi("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),i.colorSpaceToWorking(r,s)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[hi]:{primaries:e,whitePoint:n,transfer:Tr,toXYZ:Rc,fromXYZ:Pc,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:nt},outputColorSpaceConfig:{drawingBufferColorSpace:nt}},[nt]:{primaries:e,whitePoint:n,transfer:Ye,toXYZ:Rc,fromXYZ:Pc,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:nt}}}),i}var Xe=_d();function Pn(i){return i<.04045?.0773993808*i:Math.pow(.9478672986*i+.0521327014,2.4)}function Gi(i){return i<.0031308?12.92*i:1.055*Math.pow(i,.41666)-.055}var Pi,Hs=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Pi===void 0&&(Pi=Er("canvas")),Pi.width=e.width,Pi.height=e.height;let r=Pi.getContext("2d");e instanceof ImageData?r.putImageData(e,0,0):r.drawImage(e,0,0,e.width,e.height),n=Pi}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Er("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),s=r.data;for(let o=0;o<s.length;o++)s[o]=255*Pn(s[o]/255);return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(255*Pn(t[n]/255)):t[n]=Pn(t[n]);return{data:t,width:e.width,height:e.height}}return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},xd=0,Wi=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:xd++}),this.uuid=sr(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):t instanceof VideoFrame?e.set(t.displayHeight,t.displayWidth,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},r=this.data;if(r!==null){let s;if(Array.isArray(r)){s=[];for(let o=0,l=r.length;o<l;o++)r[o].isDataTexture?s.push(go(r[o].image)):s.push(go(r[o]))}else s=go(r);n.url=s}return t||(e.images[this.uuid]=n),n}};function go(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Hs.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var yd=0,vo=new U,Dt=class i extends Ln{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=1001,r=1001,s=1006,o=1008,l=1023,c=1009,a=i.DEFAULT_ANISOTROPY,h=""){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:yd++}),this.uuid=sr(),this.name="",this.source=new Wi(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=r,this.magFilter=s,this.minFilter=o,this.anisotropy=a,this.format=l,this.internalFormat=null,this.type=c,this.offset=new ue(0,0),this.repeat=new ue(1,1),this.center=new ue(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Fe,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(vo).x}get height(){return this.source.getSize(vo).y}get depth(){return this.source.getSize(vo).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r!==void 0?r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n:console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`)}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==il)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case zs:e.x=e.x-Math.floor(e.x);break;case Vi:e.x=e.x<0?0:1;break;case ks:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case zs:e.y=e.y-Math.floor(e.y);break;case Vi:e.y=e.y<0?0:1;break;case ks:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Dt.DEFAULT_IMAGE=null,Dt.DEFAULT_MAPPING=il,Dt.DEFAULT_ANISOTROPY=1;var Ke=class i{constructor(e=0,t=0,n=0,r=1){i.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,s=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*r+o[12]*s,this.y=o[1]*t+o[5]*n+o[9]*r+o[13]*s,this.z=o[2]*t+o[6]*n+o[10]*r+o[14]*s,this.w=o[3]*t+o[7]*n+o[11]*r+o[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,s,c=e.elements,a=c[0],h=c[4],d=c[8],u=c[1],p=c[5],m=c[9],v=c[2],f=c[6],g=c[10];if(Math.abs(h-u)<.01&&Math.abs(d-v)<.01&&Math.abs(m-f)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+v)<.1&&Math.abs(m+f)<.1&&Math.abs(a+p+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let y=(a+1)/2,S=(p+1)/2,R=(g+1)/2,M=(h+u)/4,I=(d+v)/4,L=(m+f)/4;return y>S&&y>R?y<.01?(n=0,r=.707106781,s=.707106781):(n=Math.sqrt(y),r=M/n,s=I/n):S>R?S<.01?(n=.707106781,r=0,s=.707106781):(r=Math.sqrt(S),n=M/r,s=L/r):R<.01?(n=.707106781,r=.707106781,s=0):(s=Math.sqrt(R),n=I/s,r=L/s),this.set(n,r,s,t),this}let x=Math.sqrt((f-m)*(f-m)+(d-v)*(d-v)+(u-h)*(u-h));return Math.abs(x)<.001&&(x=1),this.x=(f-m)/x,this.y=(d-v)/x,this.z=(u-h)/x,this.w=Math.acos((a+p+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Ge(this.x,e.x,t.x),this.y=Ge(this.y,e.y,t.y),this.z=Ge(this.z,e.z,t.z),this.w=Ge(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=Ge(this.x,e,t),this.y=Ge(this.y,e,t),this.z=Ge(this.z,e,t),this.w=Ge(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Ge(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Ws=class extends Ln{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:un,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new Ke(0,0,e,t),this.scissorTest=!1,this.viewport=new Ke(0,0,e,t);let r={width:e,height:t,depth:n.depth},s=new Dt(r);this.textures=[];let o=n.count;for(let l=0;l<o;l++)this.textures[l]=s.clone(),this.textures[l].isRenderTargetTexture=!0,this.textures[l].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview}_setTextureOptions(e={}){let t={minFilter:un,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,s=this.textures.length;r<s;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isArrayTexture=this.textures[r].image.depth>1;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let r=Object.assign({},e.textures[t].image);this.textures[t].source=new Wi(r)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},dn=class extends Ws{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Ar=class extends Dt{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=hn,this.minFilter=hn,this.wrapR=Vi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var js=class extends Dt{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=hn,this.minFilter=hn,this.wrapR=Vi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var en=class{constructor(e=new U(1/0,1/0,1/0),t=new U(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Kt.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Kt.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Kt.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let s=n.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let o=0,l=s.count;o<l;o++)e.isMesh===!0?e.getVertexPosition(o,Kt):Kt.fromBufferAttribute(s,o),Kt.applyMatrix4(e.matrixWorld),this.expandByPoint(Kt);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),us.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),us.copy(n.boundingBox)),us.applyMatrix4(e.matrixWorld),this.union(us)}let r=e.children;for(let s=0,o=r.length;s<o;s++)this.expandByObject(r[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Kt),Kt.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(gr),ds.subVectors(this.max,gr),Ii.subVectors(e.a,gr),Li.subVectors(e.b,gr),Di.subVectors(e.c,gr),Bn.subVectors(Li,Ii),zn.subVectors(Di,Li),si.subVectors(Ii,Di);let t=[0,-Bn.z,Bn.y,0,-zn.z,zn.y,0,-si.z,si.y,Bn.z,0,-Bn.x,zn.z,0,-zn.x,si.z,0,-si.x,-Bn.y,Bn.x,0,-zn.y,zn.x,0,-si.y,si.x,0];return!!_o(t,Ii,Li,Di,ds)&&(t=[1,0,0,0,1,0,0,0,1],!!_o(t,Ii,Li,Di,ds)&&(ps.crossVectors(Bn,zn),t=[ps.x,ps.y,ps.z],_o(t,Ii,Li,Di,ds)))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Kt).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=.5*this.getSize(Kt).length()),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(Tn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Tn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Tn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Tn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Tn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Tn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Tn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Tn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Tn)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},Tn=[new U,new U,new U,new U,new U,new U,new U,new U],Kt=new U,us=new en,Ii=new U,Li=new U,Di=new U,Bn=new U,zn=new U,si=new U,gr=new U,ds=new U,ps=new U,ai=new U;function _o(i,e,t,n,r){for(let s=0,o=i.length-3;s<=o;s+=3){ai.fromArray(i,s);let l=r.x*Math.abs(ai.x)+r.y*Math.abs(ai.y)+r.z*Math.abs(ai.z),c=e.dot(ai),a=t.dot(ai),h=n.dot(ai);if(Math.max(-Math.max(c,a,h),Math.min(c,a,h))>l)return!1}return!0}var Md=new en,vr=new U,xo=new U,zt=class{constructor(e=new U,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):Md.setFromPoints(e).getCenter(n);let r=0;for(let s=0,o=e.length;s<o;s++)r=Math.max(r,n.distanceToSquared(e[s]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;vr.subVectors(e,this.center);let t=vr.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),r=.5*(n-this.radius);this.center.addScaledVector(vr,r/n),this.radius+=r}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(xo.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(vr.copy(e.center).add(xo)),this.expandByPoint(vr.copy(e.center).sub(xo))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},wn=new U,yo=new U,fs=new U,kn=new U,Mo=new U,ms=new U,bo=new U,Xn=class{constructor(e=new U,t=new U(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,wn)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=wn.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(wn.copy(this.origin).addScaledVector(this.direction,t),wn.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){yo.copy(e).add(t).multiplyScalar(.5),fs.copy(t).sub(e).normalize(),kn.copy(this.origin).sub(yo);let s=.5*e.distanceTo(t),o=-this.direction.dot(fs),l=kn.dot(this.direction),c=-kn.dot(fs),a=kn.lengthSq(),h=Math.abs(1-o*o),d,u,p,m;if(h>0)if(d=o*c-l,u=o*l-c,m=s*h,d>=0)if(u>=-m)if(u<=m){let v=1/h;d*=v,u*=v,p=d*(d+o*u+2*l)+u*(o*d+u+2*c)+a}else u=s,d=Math.max(0,-(o*u+l)),p=-d*d+u*(u+2*c)+a;else u=-s,d=Math.max(0,-(o*u+l)),p=-d*d+u*(u+2*c)+a;else u<=-m?(d=Math.max(0,-(-o*s+l)),u=d>0?-s:Math.min(Math.max(-s,-c),s),p=-d*d+u*(u+2*c)+a):u<=m?(d=0,u=Math.min(Math.max(-s,-c),s),p=u*(u+2*c)+a):(d=Math.max(0,-(o*s+l)),u=d>0?s:Math.min(Math.max(-s,-c),s),p=-d*d+u*(u+2*c)+a);else u=o>0?-s:s,d=Math.max(0,-(o*u+l)),p=-d*d+u*(u+2*c)+a;return n&&n.copy(this.origin).addScaledVector(this.direction,d),r&&r.copy(yo).addScaledVector(fs,u),p}intersectSphere(e,t){wn.subVectors(e.center,this.origin);let n=wn.dot(this.direction),r=wn.dot(wn)-n*n,s=e.radius*e.radius;if(r>s)return null;let o=Math.sqrt(s-r),l=n-o,c=n+o;return c<0?null:l<0?this.at(c,t):this.at(l,t)}intersectsSphere(e){return!(e.radius<0)&&this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0?!0:e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,s,o,l,c,a=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return a>=0?(n=(e.min.x-u.x)*a,r=(e.max.x-u.x)*a):(n=(e.max.x-u.x)*a,r=(e.min.x-u.x)*a),h>=0?(s=(e.min.y-u.y)*h,o=(e.max.y-u.y)*h):(s=(e.max.y-u.y)*h,o=(e.min.y-u.y)*h),n>o||s>r?null:((s>n||isNaN(n))&&(n=s),(o<r||isNaN(r))&&(r=o),d>=0?(l=(e.min.z-u.z)*d,c=(e.max.z-u.z)*d):(l=(e.max.z-u.z)*d,c=(e.min.z-u.z)*d),n>c||l>r?null:((l>n||n!=n)&&(n=l),(c<r||r!=r)&&(r=c),r<0?null:this.at(n>=0?n:r,t)))}intersectsBox(e){return this.intersectBox(e,wn)!==null}intersectTriangle(e,t,n,r,s){Mo.subVectors(t,e),ms.subVectors(n,e),bo.crossVectors(Mo,ms);let o,l=this.direction.dot(bo);if(l>0){if(r)return null;o=1}else{if(!(l<0))return null;o=-1,l=-l}kn.subVectors(this.origin,e);let c=o*this.direction.dot(ms.crossVectors(kn,ms));if(c<0)return null;let a=o*this.direction.dot(Mo.cross(kn));if(a<0||c+a>l)return null;let h=-o*kn.dot(bo);return h<0?null:this.at(h/l,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ne=class i{constructor(e,t,n,r,s,o,l,c,a,h,d,u,p,m,v,f){i.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,s,o,l,c,a,h,d,u,p,m,v,f)}set(e,t,n,r,s,o,l,c,a,h,d,u,p,m,v,f){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=s,g[5]=o,g[9]=l,g[13]=c,g[2]=a,g[6]=h,g[10]=d,g[14]=u,g[3]=p,g[7]=m,g[11]=v,g[15]=f,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,n=e.elements,r=1/Ui.setFromMatrixColumn(e,0).length(),s=1/Ui.setFromMatrixColumn(e,1).length(),o=1/Ui.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*s,t[5]=n[5]*s,t[6]=n[6]*s,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,s=e.z,o=Math.cos(n),l=Math.sin(n),c=Math.cos(r),a=Math.sin(r),h=Math.cos(s),d=Math.sin(s);if(e.order==="XYZ"){let u=o*h,p=o*d,m=l*h,v=l*d;t[0]=c*h,t[4]=-c*d,t[8]=a,t[1]=p+m*a,t[5]=u-v*a,t[9]=-l*c,t[2]=v-u*a,t[6]=m+p*a,t[10]=o*c}else if(e.order==="YXZ"){let u=c*h,p=c*d,m=a*h,v=a*d;t[0]=u+v*l,t[4]=m*l-p,t[8]=o*a,t[1]=o*d,t[5]=o*h,t[9]=-l,t[2]=p*l-m,t[6]=v+u*l,t[10]=o*c}else if(e.order==="ZXY"){let u=c*h,p=c*d,m=a*h,v=a*d;t[0]=u-v*l,t[4]=-o*d,t[8]=m+p*l,t[1]=p+m*l,t[5]=o*h,t[9]=v-u*l,t[2]=-o*a,t[6]=l,t[10]=o*c}else if(e.order==="ZYX"){let u=o*h,p=o*d,m=l*h,v=l*d;t[0]=c*h,t[4]=m*a-p,t[8]=u*a+v,t[1]=c*d,t[5]=v*a+u,t[9]=p*a-m,t[2]=-a,t[6]=l*c,t[10]=o*c}else if(e.order==="YZX"){let u=o*c,p=o*a,m=l*c,v=l*a;t[0]=c*h,t[4]=v-u*d,t[8]=m*d+p,t[1]=d,t[5]=o*h,t[9]=-l*h,t[2]=-a*h,t[6]=p*d+m,t[10]=u-v*d}else if(e.order==="XZY"){let u=o*c,p=o*a,m=l*c,v=l*a;t[0]=c*h,t[4]=-d,t[8]=a*h,t[1]=u*d+v,t[5]=o*h,t[9]=p*d-m,t[2]=m*d-p,t[6]=l*h,t[10]=v*d+u}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(bd,e,Sd)}lookAt(e,t,n){let r=this.elements;return Nt.subVectors(e,t),Nt.lengthSq()===0&&(Nt.z=1),Nt.normalize(),Gn.crossVectors(n,Nt),Gn.lengthSq()===0&&(Math.abs(n.z)===1?Nt.x+=1e-4:Nt.z+=1e-4,Nt.normalize(),Gn.crossVectors(n,Nt)),Gn.normalize(),gs.crossVectors(Nt,Gn),r[0]=Gn.x,r[4]=gs.x,r[8]=Nt.x,r[1]=Gn.y,r[5]=gs.y,r[9]=Nt.y,r[2]=Gn.z,r[6]=gs.z,r[10]=Nt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,s=this.elements,o=n[0],l=n[4],c=n[8],a=n[12],h=n[1],d=n[5],u=n[9],p=n[13],m=n[2],v=n[6],f=n[10],g=n[14],x=n[3],y=n[7],S=n[11],R=n[15],M=r[0],I=r[4],L=r[8],P=r[12],X=r[1],J=r[5],G=r[9],te=r[13],O=r[2],N=r[6],B=r[10],q=r[14],Z=r[3],re=r[7],ae=r[11],de=r[15];return s[0]=o*M+l*X+c*O+a*Z,s[4]=o*I+l*J+c*N+a*re,s[8]=o*L+l*G+c*B+a*ae,s[12]=o*P+l*te+c*q+a*de,s[1]=h*M+d*X+u*O+p*Z,s[5]=h*I+d*J+u*N+p*re,s[9]=h*L+d*G+u*B+p*ae,s[13]=h*P+d*te+u*q+p*de,s[2]=m*M+v*X+f*O+g*Z,s[6]=m*I+v*J+f*N+g*re,s[10]=m*L+v*G+f*B+g*ae,s[14]=m*P+v*te+f*q+g*de,s[3]=x*M+y*X+S*O+R*Z,s[7]=x*I+y*J+S*N+R*re,s[11]=x*L+y*G+S*B+R*ae,s[15]=x*P+y*te+S*q+R*de,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],s=e[12],o=e[1],l=e[5],c=e[9],a=e[13],h=e[2],d=e[6],u=e[10],p=e[14];return e[3]*(+s*c*d-r*a*d-s*l*u+n*a*u+r*l*p-n*c*p)+e[7]*(+t*c*p-t*a*u+s*o*u-r*o*p+r*a*h-s*c*h)+e[11]*(+t*a*d-t*l*p-s*o*d+n*o*p+s*l*h-n*a*h)+e[15]*(-r*l*h-t*c*d+t*l*u+r*o*d-n*o*u+n*c*h)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],l=e[5],c=e[6],a=e[7],h=e[8],d=e[9],u=e[10],p=e[11],m=e[12],v=e[13],f=e[14],g=e[15],x=d*f*a-v*u*a+v*c*p-l*f*p-d*c*g+l*u*g,y=m*u*a-h*f*a-m*c*p+o*f*p+h*c*g-o*u*g,S=h*v*a-m*d*a+m*l*p-o*v*p-h*l*g+o*d*g,R=m*d*c-h*v*c-m*l*u+o*v*u+h*l*f-o*d*f,M=t*x+n*y+r*S+s*R;if(M===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let I=1/M;return e[0]=x*I,e[1]=(v*u*s-d*f*s-v*r*p+n*f*p+d*r*g-n*u*g)*I,e[2]=(l*f*s-v*c*s+v*r*a-n*f*a-l*r*g+n*c*g)*I,e[3]=(d*c*s-l*u*s-d*r*a+n*u*a+l*r*p-n*c*p)*I,e[4]=y*I,e[5]=(h*f*s-m*u*s+m*r*p-t*f*p-h*r*g+t*u*g)*I,e[6]=(m*c*s-o*f*s-m*r*a+t*f*a+o*r*g-t*c*g)*I,e[7]=(o*u*s-h*c*s+h*r*a-t*u*a-o*r*p+t*c*p)*I,e[8]=S*I,e[9]=(m*d*s-h*v*s-m*n*p+t*v*p+h*n*g-t*d*g)*I,e[10]=(o*v*s-m*l*s+m*n*a-t*v*a-o*n*g+t*l*g)*I,e[11]=(h*l*s-o*d*s-h*n*a+t*d*a+o*n*p-t*l*p)*I,e[12]=R*I,e[13]=(h*v*r-m*d*r+m*n*u-t*v*u-h*n*f+t*d*f)*I,e[14]=(m*l*r-o*v*r-m*n*c+t*v*c+o*n*f-t*l*f)*I,e[15]=(o*d*r-h*l*r+h*n*c-t*d*c-o*n*u+t*l*u)*I,this}scale(e){let t=this.elements,n=e.x,r=e.y,s=e.z;return t[0]*=n,t[4]*=r,t[8]*=s,t[1]*=n,t[5]*=r,t[9]*=s,t[2]*=n,t[6]*=r,t[10]*=s,t[3]*=n,t[7]*=r,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),s=1-n,o=e.x,l=e.y,c=e.z,a=s*o,h=s*l;return this.set(a*o+n,a*l-r*c,a*c+r*l,0,a*l+r*c,h*l+n,h*c-r*o,0,a*c-r*l,h*c+r*o,s*c*c+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,s,o){return this.set(1,n,s,0,e,1,o,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,s=t._x,o=t._y,l=t._z,c=t._w,a=s+s,h=o+o,d=l+l,u=s*a,p=s*h,m=s*d,v=o*h,f=o*d,g=l*d,x=c*a,y=c*h,S=c*d,R=n.x,M=n.y,I=n.z;return r[0]=(1-(v+g))*R,r[1]=(p+S)*R,r[2]=(m-y)*R,r[3]=0,r[4]=(p-S)*M,r[5]=(1-(u+g))*M,r[6]=(f+x)*M,r[7]=0,r[8]=(m+y)*I,r[9]=(f-x)*I,r[10]=(1-(u+v))*I,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements,s=Ui.set(r[0],r[1],r[2]).length(),o=Ui.set(r[4],r[5],r[6]).length(),l=Ui.set(r[8],r[9],r[10]).length();this.determinant()<0&&(s=-s),e.x=r[12],e.y=r[13],e.z=r[14],$t.copy(this);let c=1/s,a=1/o,h=1/l;return $t.elements[0]*=c,$t.elements[1]*=c,$t.elements[2]*=c,$t.elements[4]*=a,$t.elements[5]*=a,$t.elements[6]*=a,$t.elements[8]*=h,$t.elements[9]*=h,$t.elements[10]*=h,t.setFromRotationMatrix($t),n.x=s,n.y=o,n.z=l,this}makePerspective(e,t,n,r,s,o,l=2e3,c=!1){let a=this.elements,h=2*s/(t-e),d=2*s/(n-r),u=(t+e)/(t-e),p=(n+r)/(n-r),m,v;if(c)m=s/(o-s),v=o*s/(o-s);else if(l===In)m=-(o+s)/(o-s),v=-2*o*s/(o-s);else{if(l!==wr)throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+l);m=-o/(o-s),v=-o*s/(o-s)}return a[0]=h,a[4]=0,a[8]=u,a[12]=0,a[1]=0,a[5]=d,a[9]=p,a[13]=0,a[2]=0,a[6]=0,a[10]=m,a[14]=v,a[3]=0,a[7]=0,a[11]=-1,a[15]=0,this}makeOrthographic(e,t,n,r,s,o,l=2e3,c=!1){let a=this.elements,h=2/(t-e),d=2/(n-r),u=-(t+e)/(t-e),p=-(n+r)/(n-r),m,v;if(c)m=1/(o-s),v=o/(o-s);else if(l===In)m=-2/(o-s),v=-(o+s)/(o-s);else{if(l!==wr)throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+l);m=-1/(o-s),v=-s/(o-s)}return a[0]=h,a[4]=0,a[8]=0,a[12]=u,a[1]=0,a[5]=d,a[9]=0,a[13]=p,a[2]=0,a[6]=0,a[10]=m,a[14]=v,a[3]=0,a[7]=0,a[11]=0,a[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let r=0;r<16;r++)if(t[r]!==n[r])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},Ui=new U,$t=new Ne,bd=new U(0,0,0),Sd=new U(1,1,1),Gn=new U,gs=new U,Nt=new U,Ic=new Ne,Lc=new wt,Et=class i{constructor(e=0,t=0,n=0,r=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=r}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,s=r[0],o=r[4],l=r[8],c=r[1],a=r[5],h=r[9],d=r[2],u=r[6],p=r[10];switch(t){case"XYZ":this._y=Math.asin(Ge(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,p),this._z=Math.atan2(-o,s)):(this._x=Math.atan2(u,a),this._z=0);break;case"YXZ":this._x=Math.asin(-Ge(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(l,p),this._z=Math.atan2(c,a)):(this._y=Math.atan2(-d,s),this._z=0);break;case"ZXY":this._x=Math.asin(Ge(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,p),this._z=Math.atan2(-o,a)):(this._y=0,this._z=Math.atan2(c,s));break;case"ZYX":this._y=Math.asin(-Ge(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,p),this._z=Math.atan2(c,s)):(this._x=0,this._z=Math.atan2(-o,a));break;case"YZX":this._z=Math.asin(Ge(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-h,a),this._y=Math.atan2(-d,s)):(this._x=0,this._y=Math.atan2(l,p));break;case"XZY":this._z=Math.asin(-Ge(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(u,a),this._y=Math.atan2(l,s)):(this._x=Math.atan2(-h,p),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Ic.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Ic,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Lc.setFromEuler(this),this.setFromQuaternion(Lc,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Et.DEFAULT_ORDER="XYZ";var ji=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},Td=0,Dc=new U,Ni=new wt,En=new Ne,vs=new U,_r=new U,wd=new U,Ed=new wt,Uc=new U(1,0,0),Nc=new U(0,1,0),Fc=new U(0,0,1),Oc={type:"added"},Ad={type:"removed"},Fi={type:"childadded",child:null},So={type:"childremoved",child:null},_t=class i extends Ln{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Td++}),this.uuid=sr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new U,t=new Et,n=new wt,r=new U(1,1,1);t._onChange(function(){n.setFromEuler(t,!1)}),n._onChange(function(){t.setFromQuaternion(n,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:r},modelViewMatrix:{value:new Ne},normalMatrix:{value:new Fe}}),this.matrix=new Ne,this.matrixWorld=new Ne,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new ji,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Ni.setFromAxisAngle(e,t),this.quaternion.multiply(Ni),this}rotateOnWorldAxis(e,t){return Ni.setFromAxisAngle(e,t),this.quaternion.premultiply(Ni),this}rotateX(e){return this.rotateOnAxis(Uc,e)}rotateY(e){return this.rotateOnAxis(Nc,e)}rotateZ(e){return this.rotateOnAxis(Fc,e)}translateOnAxis(e,t){return Dc.copy(e).applyQuaternion(this.quaternion),this.position.add(Dc.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Uc,e)}translateY(e){return this.translateOnAxis(Nc,e)}translateZ(e){return this.translateOnAxis(Fc,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(En.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?vs.copy(e):vs.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),_r.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?En.lookAt(_r,vs,this.up):En.lookAt(vs,_r,this.up),this.quaternion.setFromRotationMatrix(En),r&&(En.extractRotation(r.matrixWorld),Ni.setFromRotationMatrix(En),this.quaternion.premultiply(Ni.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Oc),Fi.child=e,this.dispatchEvent(Fi),Fi.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Ad),So.child=e,this.dispatchEvent(So),So.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),En.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),En.multiply(e.parent.matrixWorld)),e.applyMatrix4(En),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Oc),Fi.child=e,this.dispatchEvent(Fi),Fi.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let s=this.children[n].getObjectByProperty(e,t);if(s!==void 0)return s}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let s=0,o=r.length;s<o;s++)r[s].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(_r,e,wd),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(_r,Ed,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){let n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let r=this.children;for(let s=0,o=r.length;s<o;s++)r[s].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let r={};function s(l,c){return l[c.uuid]===void 0&&(l[c.uuid]=c.toJSON(e)),c.uuid}if(r.uuid=this.uuid,r.type=this.type,this.name!==""&&(r.name=this.name),this.castShadow===!0&&(r.castShadow=!0),this.receiveShadow===!0&&(r.receiveShadow=!0),this.visible===!1&&(r.visible=!1),this.frustumCulled===!1&&(r.frustumCulled=!1),this.renderOrder!==0&&(r.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(r.matrixAutoUpdate=!1),this.isInstancedMesh&&(r.type="InstancedMesh",r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type="BatchedMesh",r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(l=>({...l,boundingBox:l.boundingBox?l.boundingBox.toJSON():void 0,boundingSphere:l.boundingSphere?l.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(l=>({...l})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON())),this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=s(e.geometries,this.geometry);let l=this.geometry.parameters;if(l!==void 0&&l.shapes!==void 0){let c=l.shapes;if(Array.isArray(c))for(let a=0,h=c.length;a<h;a++){let d=c[a];s(e.shapes,d)}else s(e.shapes,c)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let l=[];for(let c=0,a=this.material.length;c<a;c++)l.push(s(e.materials,this.material[c]));r.material=l}else r.material=s(e.materials,this.material);if(this.children.length>0){r.children=[];for(let l=0;l<this.children.length;l++)r.children.push(this.children[l].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let l=0;l<this.animations.length;l++){let c=this.animations[l];r.animations.push(s(e.animations,c))}}if(t){let l=o(e.geometries),c=o(e.materials),a=o(e.textures),h=o(e.images),d=o(e.shapes),u=o(e.skeletons),p=o(e.animations),m=o(e.nodes);l.length>0&&(n.geometries=l),c.length>0&&(n.materials=c),a.length>0&&(n.textures=a),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),u.length>0&&(n.skeletons=u),p.length>0&&(n.animations=p),m.length>0&&(n.nodes=m)}return n.object=r,n;function o(l){let c=[];for(let a in l){let h=l[a];delete h.metadata,c.push(h)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let r=e.children[n];this.add(r.clone())}return this}};_t.DEFAULT_UP=new U(0,1,0),_t.DEFAULT_MATRIX_AUTO_UPDATE=!0,_t.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Qt=new U,An=new U,To=new U,Cn=new U,Oi=new U,Bi=new U,Bc=new U,wo=new U,Eo=new U,Ao=new U,Co=new Ke,Ro=new Ke,Po=new Ke,Rn=class i{constructor(e=new U,t=new U,n=new U){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Qt.subVectors(e,t),r.cross(Qt);let s=r.lengthSq();return s>0?r.multiplyScalar(1/Math.sqrt(s)):r.set(0,0,0)}static getBarycoord(e,t,n,r,s){Qt.subVectors(r,t),An.subVectors(n,t),To.subVectors(e,t);let o=Qt.dot(Qt),l=Qt.dot(An),c=Qt.dot(To),a=An.dot(An),h=An.dot(To),d=o*a-l*l;if(d===0)return s.set(0,0,0),null;let u=1/d,p=(a*c-l*h)*u,m=(o*h-l*c)*u;return s.set(1-p-m,m,p)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,Cn)!==null&&Cn.x>=0&&Cn.y>=0&&Cn.x+Cn.y<=1}static getInterpolation(e,t,n,r,s,o,l,c){return this.getBarycoord(e,t,n,r,Cn)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(s,Cn.x),c.addScaledVector(o,Cn.y),c.addScaledVector(l,Cn.z),c)}static getInterpolatedAttribute(e,t,n,r,s,o){return Co.setScalar(0),Ro.setScalar(0),Po.setScalar(0),Co.fromBufferAttribute(e,t),Ro.fromBufferAttribute(e,n),Po.fromBufferAttribute(e,r),o.setScalar(0),o.addScaledVector(Co,s.x),o.addScaledVector(Ro,s.y),o.addScaledVector(Po,s.z),o}static isFrontFacing(e,t,n,r){return Qt.subVectors(n,t),An.subVectors(e,t),Qt.cross(An).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Qt.subVectors(this.c,this.b),An.subVectors(this.a,this.b),.5*Qt.cross(An).length()}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,r,s){return i.getInterpolation(e,this.a,this.b,this.c,t,n,r,s)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,s=this.c,o,l;Oi.subVectors(r,n),Bi.subVectors(s,n),wo.subVectors(e,n);let c=Oi.dot(wo),a=Bi.dot(wo);if(c<=0&&a<=0)return t.copy(n);Eo.subVectors(e,r);let h=Oi.dot(Eo),d=Bi.dot(Eo);if(h>=0&&d<=h)return t.copy(r);let u=c*d-h*a;if(u<=0&&c>=0&&h<=0)return o=c/(c-h),t.copy(n).addScaledVector(Oi,o);Ao.subVectors(e,s);let p=Oi.dot(Ao),m=Bi.dot(Ao);if(m>=0&&p<=m)return t.copy(s);let v=p*a-c*m;if(v<=0&&a>=0&&m<=0)return l=a/(a-m),t.copy(n).addScaledVector(Bi,l);let f=h*m-p*d;if(f<=0&&d-h>=0&&p-m>=0)return Bc.subVectors(s,r),l=(d-h)/(d-h+(p-m)),t.copy(r).addScaledVector(Bc,l);let g=1/(f+v+u);return o=v*g,l=u*g,t.copy(n).addScaledVector(Oi,o).addScaledVector(Bi,l)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Kh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Vn={h:0,s:0,l:0},_s={h:0,s:0,l:0};function Io(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+6*(e-i)*t:t<.5?e:t<2/3?i+6*(e-i)*(2/3-t):i}var Ce=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let r=e;r&&r.isColor?this.copy(r):typeof r=="number"?this.setHex(r):typeof r=="string"&&this.setStyle(r)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=nt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(255&e)/255,Xe.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=Xe.workingColorSpace){return this.r=e,this.g=t,this.b=n,Xe.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=Xe.workingColorSpace){if(e=vd(e,1),t=Ge(t,0,1),n=Ge(n,0,1),t===0)this.r=this.g=this.b=n;else{let s=n<=.5?n*(1+t):n+t-n*t,o=2*n-s;this.r=Io(o,s,e+1/3),this.g=Io(o,s,e),this.b=Io(o,s,e-1/3)}return Xe.colorSpaceToWorking(this,r),this}setStyle(e,t=nt){function n(s){s!==void 0&&parseFloat(s)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,o=r[1],l=r[2];switch(o){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return n(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(l))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=r[1],o=s.length;if(o===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(s,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=nt){let n=Kh[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Pn(e.r),this.g=Pn(e.g),this.b=Pn(e.b),this}copyLinearToSRGB(e){return this.r=Gi(e.r),this.g=Gi(e.g),this.b=Gi(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=nt){return Xe.workingToColorSpace(St.copy(this),e),65536*Math.round(Ge(255*St.r,0,255))+256*Math.round(Ge(255*St.g,0,255))+Math.round(Ge(255*St.b,0,255))}getHexString(e=nt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Xe.workingColorSpace){Xe.workingToColorSpace(St.copy(this),t);let n=St.r,r=St.g,s=St.b,o=Math.max(n,r,s),l=Math.min(n,r,s),c,a,h=(l+o)/2;if(l===o)c=0,a=0;else{let d=o-l;switch(a=h<=.5?d/(o+l):d/(2-o-l),o){case n:c=(r-s)/d+(r<s?6:0);break;case r:c=(s-n)/d+2;break;case s:c=(n-r)/d+4}c/=6}return e.h=c,e.s=a,e.l=h,e}getRGB(e,t=Xe.workingColorSpace){return Xe.workingToColorSpace(St.copy(this),t),e.r=St.r,e.g=St.g,e.b=St.b,e}getStyle(e=nt){Xe.workingToColorSpace(St.copy(this),e);let t=St.r,n=St.g,r=St.b;return e!==nt?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`:`rgb(${Math.round(255*t)},${Math.round(255*n)},${Math.round(255*r)})`}offsetHSL(e,t,n){return this.getHSL(Vn),this.setHSL(Vn.h+e,Vn.s+t,Vn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Vn),e.getHSL(_s);let n=po(Vn.h,_s.h,t),r=po(Vn.s,_s.s,t),s=po(Vn.l,_s.l,t);return this.setHSL(n,r,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,s=e.elements;return this.r=s[0]*t+s[3]*n+s[6]*r,this.g=s[1]*t+s[4]*n+s[7]*r,this.b=s[2]*t+s[5]*n+s[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},St=new Ce;Ce.NAMES=Kh;var Cd=0,pn=class extends Ln{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Cd++}),this.uuid=sr(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ce(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=ci,this.stencilZFail=ci,this.stencilZPass=ci,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r!==void 0?r&&r.isColor?r.set(n):r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n:console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`)}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};function r(s){let o=[];for(let l in s){let c=s[l];delete c.metadata,o.push(c)}return o}if(n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==1&&(n.blending=this.blending),this.side!==0&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==204&&(n.blendSrc=this.blendSrc),this.blendDst!==205&&(n.blendDst=this.blendDst),this.blendEquation!==100&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==3&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==519&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==ci&&(n.stencilFail=this.stencilFail),this.stencilZFail!==ci&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==ci&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData),t){let s=r(e.textures),o=r(e.images);s.length>0&&(n.textures=s),o.length>0&&(n.images=o)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let r=t.length;n=new Array(r);for(let s=0;s!==r;++s)n[s]=t[s].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}},at=class extends pn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ce(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Et,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},Zf=Rd();function Rd(){let i=new ArrayBuffer(4),e=new Float32Array(i),t=new Uint32Array(i),n=new Uint32Array(512),r=new Uint32Array(512);for(let c=0;c<256;++c){let a=c-127;a<-27?(n[c]=0,n[256|c]=32768,r[c]=24,r[256|c]=24):a<-14?(n[c]=1024>>-a-14,n[256|c]=1024>>-a-14|32768,r[c]=-a-1,r[256|c]=-a-1):a<=15?(n[c]=a+15<<10,n[256|c]=a+15<<10|32768,r[c]=13,r[256|c]=13):a<128?(n[c]=31744,n[256|c]=64512,r[c]=24,r[256|c]=24):(n[c]=31744,n[256|c]=64512,r[c]=13,r[256|c]=13)}let s=new Uint32Array(2048),o=new Uint32Array(64),l=new Uint32Array(64);for(let c=1;c<1024;++c){let a=c<<13,h=0;for(;!(8388608&a);)a<<=1,h-=8388608;a&=-8388609,h+=947912704,s[c]=a|h}for(let c=1024;c<2048;++c)s[c]=939524096+(c-1024<<13);for(let c=1;c<31;++c)o[c]=c<<23;o[31]=1199570944,o[32]=2147483648;for(let c=33;c<63;++c)o[c]=2147483648+(c-32<<23);o[63]=3347054592;for(let c=1;c<64;++c)c!==32&&(l[c]=1024);return{floatView:e,uint32View:t,baseTable:n,shiftTable:r,mantissaTable:s,exponentTable:o,offsetTable:l}}var ct=new U,xs=new ue,Pd=0,Rt=class{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Pd++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Wo,this.updateRanges=[],this.gpuType=_n,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,s=this.itemSize;r<s;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)xs.fromBufferAttribute(this,t),xs.applyMatrix3(e),this.setXY(t,xs.x,xs.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)ct.fromBufferAttribute(this,t),ct.applyMatrix3(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)ct.fromBufferAttribute(this,t),ct.applyMatrix4(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)ct.fromBufferAttribute(this,t),ct.applyNormalMatrix(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)ct.fromBufferAttribute(this,t),ct.transformDirection(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=mr(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=Lt(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=mr(t,this.array)),t}setX(e,t){return this.normalized&&(t=Lt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=mr(t,this.array)),t}setY(e,t){return this.normalized&&(t=Lt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=mr(t,this.array)),t}setZ(e,t){return this.normalized&&(t=Lt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=mr(t,this.array)),t}setW(e,t){return this.normalized&&(t=Lt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=Lt(t,this.array),n=Lt(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=Lt(t,this.array),n=Lt(n,this.array),r=Lt(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,s){return e*=this.itemSize,this.normalized&&(t=Lt(t,this.array),n=Lt(n,this.array),r=Lt(r,this.array),s=Lt(s,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Wo&&(e.usage=this.usage),e}};var Cr=class extends Rt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Rr=class extends Rt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Se=class extends Rt{constructor(e,t,n){super(new Float32Array(e),t,n)}},Id=0,jt=new Ne,Lo=new _t,zi=new U,Ft=new en,xr=new en,mt=new U,je=class i extends Ln{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Id++}),this.uuid=sr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Gl(e)?Rr:Cr)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let s=new Fe().getNormalMatrix(e);n.applyNormalMatrix(s),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return jt.makeRotationFromQuaternion(e),this.applyMatrix4(jt),this}rotateX(e){return jt.makeRotationX(e),this.applyMatrix4(jt),this}rotateY(e){return jt.makeRotationY(e),this.applyMatrix4(jt),this}rotateZ(e){return jt.makeRotationZ(e),this.applyMatrix4(jt),this}translate(e,t,n){return jt.makeTranslation(e,t,n),this.applyMatrix4(jt),this}scale(e,t,n){return jt.makeScale(e,t,n),this.applyMatrix4(jt),this}lookAt(e){return Lo.lookAt(e),Lo.updateMatrix(),this.applyMatrix4(Lo.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(zi).negate(),this.translate(zi.x,zi.y,zi.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let r=0,s=e.length;r<s;r++){let o=e[r];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Se(n,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let s=e[r];t.setXYZ(r,s.x,s.y,s.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new en);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),void this.boundingBox.set(new U(-1/0,-1/0,-1/0),new U(1/0,1/0,1/0));if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,r=t.length;n<r;n++){let s=t[n];Ft.setFromBufferAttribute(s),this.morphTargetsRelative?(mt.addVectors(this.boundingBox.min,Ft.min),this.boundingBox.expandByPoint(mt),mt.addVectors(this.boundingBox.max,Ft.max),this.boundingBox.expandByPoint(mt)):(this.boundingBox.expandByPoint(Ft.min),this.boundingBox.expandByPoint(Ft.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new zt);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),void this.boundingSphere.set(new U,1/0);if(e){let n=this.boundingSphere.center;if(Ft.setFromBufferAttribute(e),t)for(let s=0,o=t.length;s<o;s++){let l=t[s];xr.setFromBufferAttribute(l),this.morphTargetsRelative?(mt.addVectors(Ft.min,xr.min),Ft.expandByPoint(mt),mt.addVectors(Ft.max,xr.max),Ft.expandByPoint(mt)):(Ft.expandByPoint(xr.min),Ft.expandByPoint(xr.max))}Ft.getCenter(n);let r=0;for(let s=0,o=e.count;s<o;s++)mt.fromBufferAttribute(e,s),r=Math.max(r,n.distanceToSquared(mt));if(t)for(let s=0,o=t.length;s<o;s++){let l=t[s],c=this.morphTargetsRelative;for(let a=0,h=l.count;a<h;a++)mt.fromBufferAttribute(l,a),c&&(zi.fromBufferAttribute(e,a),mt.add(zi)),r=Math.max(r,n.distanceToSquared(mt))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0)return void console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");let n=t.position,r=t.normal,s=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Rt(new Float32Array(4*n.count),4));let o=this.getAttribute("tangent"),l=[],c=[];for(let L=0;L<n.count;L++)l[L]=new U,c[L]=new U;let a=new U,h=new U,d=new U,u=new ue,p=new ue,m=new ue,v=new U,f=new U;function g(L,P,X){a.fromBufferAttribute(n,L),h.fromBufferAttribute(n,P),d.fromBufferAttribute(n,X),u.fromBufferAttribute(s,L),p.fromBufferAttribute(s,P),m.fromBufferAttribute(s,X),h.sub(a),d.sub(a),p.sub(u),m.sub(u);let J=1/(p.x*m.y-m.x*p.y);isFinite(J)&&(v.copy(h).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(J),f.copy(d).multiplyScalar(p.x).addScaledVector(h,-m.x).multiplyScalar(J),l[L].add(v),l[P].add(v),l[X].add(v),c[L].add(f),c[P].add(f),c[X].add(f))}let x=this.groups;x.length===0&&(x=[{start:0,count:e.count}]);for(let L=0,P=x.length;L<P;++L){let X=x[L],J=X.start;for(let G=J,te=J+X.count;G<te;G+=3)g(e.getX(G+0),e.getX(G+1),e.getX(G+2))}let y=new U,S=new U,R=new U,M=new U;function I(L){R.fromBufferAttribute(r,L),M.copy(R);let P=l[L];y.copy(P),y.sub(R.multiplyScalar(R.dot(P))).normalize(),S.crossVectors(M,P);let X=S.dot(c[L])<0?-1:1;o.setXYZW(L,y.x,y.y,y.z,X)}for(let L=0,P=x.length;L<P;++L){let X=x[L],J=X.start;for(let G=J,te=J+X.count;G<te;G+=3)I(e.getX(G+0)),I(e.getX(G+1)),I(e.getX(G+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new Rt(new Float32Array(3*t.count),3),this.setAttribute("normal",n);else for(let u=0,p=n.count;u<p;u++)n.setXYZ(u,0,0,0);let r=new U,s=new U,o=new U,l=new U,c=new U,a=new U,h=new U,d=new U;if(e)for(let u=0,p=e.count;u<p;u+=3){let m=e.getX(u+0),v=e.getX(u+1),f=e.getX(u+2);r.fromBufferAttribute(t,m),s.fromBufferAttribute(t,v),o.fromBufferAttribute(t,f),h.subVectors(o,s),d.subVectors(r,s),h.cross(d),l.fromBufferAttribute(n,m),c.fromBufferAttribute(n,v),a.fromBufferAttribute(n,f),l.add(h),c.add(h),a.add(h),n.setXYZ(m,l.x,l.y,l.z),n.setXYZ(v,c.x,c.y,c.z),n.setXYZ(f,a.x,a.y,a.z)}else for(let u=0,p=t.count;u<p;u+=3)r.fromBufferAttribute(t,u+0),s.fromBufferAttribute(t,u+1),o.fromBufferAttribute(t,u+2),h.subVectors(o,s),d.subVectors(r,s),h.cross(d),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)mt.fromBufferAttribute(e,t),mt.normalize(),e.setXYZ(t,mt.x,mt.y,mt.z)}toNonIndexed(){function e(l,c){let a=l.array,h=l.itemSize,d=l.normalized,u=new a.constructor(c.length*h),p=0,m=0;for(let v=0,f=c.length;v<f;v++){p=l.isInterleavedBufferAttribute?c[v]*l.data.stride+l.offset:c[v]*h;for(let g=0;g<h;g++)u[m++]=a[p++]}return new Rt(u,h,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,r=this.attributes;for(let l in r){let c=e(r[l],n);t.setAttribute(l,c)}let s=this.morphAttributes;for(let l in s){let c=[],a=s[l];for(let h=0,d=a.length;h<d;h++){let u=e(a[h],n);c.push(u)}t.morphAttributes[l]=c}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let l=0,c=o.length;l<c;l++){let a=o[l];t.addGroup(a.start,a.count,a.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let c=this.parameters;for(let a in c)c[a]!==void 0&&(e[a]=c[a]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let c in n){let a=n[c];e.data.attributes[c]=a.toJSON(e.data)}let r={},s=!1;for(let c in this.morphAttributes){let a=this.morphAttributes[c],h=[];for(let d=0,u=a.length;d<u;d++){let p=a[d];h.push(p.toJSON(e.data))}h.length>0&&(r[c]=h,s=!0)}s&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let l=this.boundingSphere;return l!==null&&(e.data.boundingSphere=l.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let a in r){let h=r[a];this.setAttribute(a,h.clone(t))}let s=e.morphAttributes;for(let a in s){let h=[],d=s[a];for(let u=0,p=d.length;u<p;u++)h.push(d[u].clone(t));this.morphAttributes[a]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let a=0,h=o.length;a<h;a++){let d=o[a];this.addGroup(d.start,d.count,d.materialIndex)}let l=e.boundingBox;l!==null&&(this.boundingBox=l.clone());let c=e.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},zc=new Ne,oi=new Xn,ys=new zt,kc=new U,Ms=new U,bs=new U,Ss=new U,Do=new U,Ts=new U,Gc=new U,ws=new U,qe=class extends _t{constructor(e=new je,t=new at){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=n.length;r<s;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,s=n.morphAttributes.position,o=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(s&&l){Ts.set(0,0,0);for(let c=0,a=s.length;c<a;c++){let h=l[c],d=s[c];h!==0&&(Do.fromBufferAttribute(d,e),o?Ts.addScaledVector(Do,h):Ts.addScaledVector(Do.sub(t),h))}t.add(Ts)}return t}raycast(e,t){let n=this.geometry,r=this.material,s=this.matrixWorld;if(r!==void 0){if(n.boundingSphere===null&&n.computeBoundingSphere(),ys.copy(n.boundingSphere),ys.applyMatrix4(s),oi.copy(e.ray).recast(e.near),ys.containsPoint(oi.origin)===!1&&(oi.intersectSphere(ys,kc)===null||oi.origin.distanceToSquared(kc)>(e.far-e.near)**2))return;zc.copy(s).invert(),oi.copy(e.ray).applyMatrix4(zc),n.boundingBox!==null&&oi.intersectsBox(n.boundingBox)===!1||this._computeIntersections(e,t,oi)}}_computeIntersections(e,t,n){let r,s=this.geometry,o=this.material,l=s.index,c=s.attributes.position,a=s.attributes.uv,h=s.attributes.uv1,d=s.attributes.normal,u=s.groups,p=s.drawRange;if(l!==null)if(Array.isArray(o))for(let m=0,v=u.length;m<v;m++){let f=u[m],g=o[f.materialIndex];for(let x=Math.max(f.start,p.start),y=Math.min(l.count,Math.min(f.start+f.count,p.start+p.count));x<y;x+=3)r=Es(this,g,e,n,a,h,d,l.getX(x),l.getX(x+1),l.getX(x+2)),r&&(r.faceIndex=Math.floor(x/3),r.face.materialIndex=f.materialIndex,t.push(r))}else for(let m=Math.max(0,p.start),v=Math.min(l.count,p.start+p.count);m<v;m+=3)r=Es(this,o,e,n,a,h,d,l.getX(m),l.getX(m+1),l.getX(m+2)),r&&(r.faceIndex=Math.floor(m/3),t.push(r));else if(c!==void 0)if(Array.isArray(o))for(let m=0,v=u.length;m<v;m++){let f=u[m],g=o[f.materialIndex];for(let x=Math.max(f.start,p.start),y=Math.min(c.count,Math.min(f.start+f.count,p.start+p.count));x<y;x+=3)r=Es(this,g,e,n,a,h,d,x,x+1,x+2),r&&(r.faceIndex=Math.floor(x/3),r.face.materialIndex=f.materialIndex,t.push(r))}else for(let m=Math.max(0,p.start),v=Math.min(c.count,p.start+p.count);m<v;m+=3)r=Es(this,o,e,n,a,h,d,m,m+1,m+2),r&&(r.faceIndex=Math.floor(m/3),t.push(r))}};function Es(i,e,t,n,r,s,o,l,c,a){i.getVertexPosition(l,Ms),i.getVertexPosition(c,bs),i.getVertexPosition(a,Ss);let h=(function(d,u,p,m,v,f,g,x){let y;if(y=u.side===1?m.intersectTriangle(g,f,v,!0,x):m.intersectTriangle(v,f,g,u.side===0,x),y===null)return null;ws.copy(x),ws.applyMatrix4(d.matrixWorld);let S=p.ray.origin.distanceTo(ws);return S<p.near||S>p.far?null:{distance:S,point:ws.clone(),object:d}})(i,e,t,n,Ms,bs,Ss,Gc);if(h){let d=new U;Rn.getBarycoord(Gc,Ms,bs,Ss,d),r&&(h.uv=Rn.getInterpolatedAttribute(r,l,c,a,d,new ue)),s&&(h.uv1=Rn.getInterpolatedAttribute(s,l,c,a,d,new ue)),o&&(h.normal=Rn.getInterpolatedAttribute(o,l,c,a,d,new U),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let u={a:l,b:c,c:a,normal:new U,materialIndex:0};Rn.getNormal(Ms,bs,Ss,u.normal),h.face=u,h.barycoord=d}return h}var Dn=class i extends je{constructor(e=1,t=1,n=1,r=1,s=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:s,depthSegments:o};let l=this;r=Math.floor(r),s=Math.floor(s),o=Math.floor(o);let c=[],a=[],h=[],d=[],u=0,p=0;function m(v,f,g,x,y,S,R,M,I,L,P){let X=S/I,J=R/L,G=S/2,te=R/2,O=M/2,N=I+1,B=L+1,q=0,Z=0,re=new U;for(let ae=0;ae<B;ae++){let de=ae*J-te;for(let Y=0;Y<N;Y++){let H=Y*X-G;re[v]=H*x,re[f]=de*y,re[g]=O,a.push(re.x,re.y,re.z),re[v]=0,re[f]=0,re[g]=M>0?1:-1,h.push(re.x,re.y,re.z),d.push(Y/I),d.push(1-ae/L),q+=1}}for(let ae=0;ae<L;ae++)for(let de=0;de<I;de++){let Y=u+de+N*ae,H=u+de+N*(ae+1),K=u+(de+1)+N*(ae+1),$=u+(de+1)+N*ae;c.push(Y,H,$),c.push(H,K,$),Z+=6}l.addGroup(p,Z,P),p+=Z,u+=q}m("z","y","x",-1,-1,n,t,e,o,s,0),m("z","y","x",1,-1,n,t,-e,o,s,1),m("x","z","y",1,1,e,n,t,r,o,2),m("x","z","y",1,-1,e,n,-t,r,o,3),m("x","y","z",1,-1,e,t,n,r,s,4),m("x","y","z",-1,-1,e,t,-n,r,s,5),this.setIndex(c),this.setAttribute("position",new Se(a,3)),this.setAttribute("normal",new Se(h,3)),this.setAttribute("uv",new Se(d,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function bi(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let r=i[t][n];r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)?r.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=r.clone():Array.isArray(r)?e[t][n]=r.slice():e[t][n]=r}}return e}function At(i){let e={};for(let t=0;t<i.length;t++){let n=bi(i[t]);for(let r in n)e[r]=n[r]}return e}function Vl(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Xe.workingColorSpace}var $h={clone:bi,merge:At},gt=class extends pn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,this.fragmentShader=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=bi(e.uniforms),this.uniformsGroups=(function(t){let n=[];for(let r=0;r<t.length;r++)n.push(t[r].clone());return n})(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let r in this.uniforms){let s=this.uniforms[r].value;s&&s.isTexture?t.uniforms[r]={type:"t",value:s.toJSON(e).uuid}:s&&s.isColor?t.uniforms[r]={type:"c",value:s.getHex()}:s&&s.isVector2?t.uniforms[r]={type:"v2",value:s.toArray()}:s&&s.isVector3?t.uniforms[r]={type:"v3",value:s.toArray()}:s&&s.isVector4?t.uniforms[r]={type:"v4",value:s.toArray()}:s&&s.isMatrix3?t.uniforms[r]={type:"m3",value:s.toArray()}:s&&s.isMatrix4?t.uniforms[r]={type:"m4",value:s.toArray()}:t.uniforms[r]={value:s}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let r in this.extensions)this.extensions[r]===!0&&(n[r]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}},Xi=class extends _t{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ne,this.projectionMatrix=new Ne,this.projectionMatrixInverse=new Ne,this.coordinateSystem=In,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Hn=new U,Vc=new ue,Hc=new ue,Tt=class extends Xi{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=2*Vs*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(.5*Bs*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return 2*Vs*Math.atan(Math.tan(.5*Bs*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Hn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Hn.x,Hn.y).multiplyScalar(-e/Hn.z),Hn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Hn.x,Hn.y).multiplyScalar(-e/Hn.z)}getViewSize(e,t){return this.getViewBounds(e,Vc,Hc),t.subVectors(Hc,Vc)}setViewOffset(e,t,n,r,s,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(.5*Bs*this.fov)/this.zoom,n=2*t,r=this.aspect*n,s=-.5*r,o=this.view;if(this.view!==null&&this.view.enabled){let c=o.fullWidth,a=o.fullHeight;s+=o.offsetX*r/c,t-=o.offsetY*n/a,r*=o.width/c,n*=o.height/a}let l=this.filmOffset;l!==0&&(s+=e*l/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},ki=-90,Xs=class extends _t{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new Tt(ki,1,e,t);r.layers=this.layers,this.add(r);let s=new Tt(ki,1,e,t);s.layers=this.layers,this.add(s);let o=new Tt(ki,1,e,t);o.layers=this.layers,this.add(o);let l=new Tt(ki,1,e,t);l.layers=this.layers,this.add(l);let c=new Tt(ki,1,e,t);c.layers=this.layers,this.add(c);let a=new Tt(ki,1,e,t);a.layers=this.layers,this.add(a)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,s,o,l,c]=t;for(let a of t)this.remove(a);if(e===In)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),l.up.set(0,1,0),l.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else{if(e!==wr)throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),l.up.set(0,-1,0),l.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1)}for(let a of t)this.add(a),a.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,o,l,c,a,h]=this.children,d=e.getRenderTarget(),u=e.getActiveCubeFace(),p=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let v=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,e.setRenderTarget(n,0,r),e.render(t,s),e.setRenderTarget(n,1,r),e.render(t,o),e.setRenderTarget(n,2,r),e.render(t,l),e.setRenderTarget(n,3,r),e.render(t,c),e.setRenderTarget(n,4,r),e.render(t,a),n.texture.generateMipmaps=v,e.setRenderTarget(n,5,r),e.render(t,h),e.setRenderTarget(d,u,p),e.xr.enabled=m,n.texture.needsPMREMUpdate=!0}},Pr=class extends Dt{constructor(e=[],t=301,n,r,s,o,l,c,a,h){super(e,t,n,r,s,o,l,c,a,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},qs=class extends dn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new Pr(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},r=new Dn(5,5,5),s=new gt({name:"CubemapFromEquirect",uniforms:bi(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});s.uniforms.tEquirect.value=t;let o=new qe(r,s),l=t.minFilter;return t.minFilter===xi&&(t.minFilter=un),new Xs(1,10,this).update(e,o),t.minFilter=l,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let s=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,r);e.setRenderTarget(s)}},Ot=class extends _t{constructor(){super(),this.isGroup=!0,this.type="Group"}},Ld={type:"move"},qi=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Ot,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Ot,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new U,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new U),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Ot,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new U,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new U),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,s=null,o=null,l=this._targetRay,c=this._grip,a=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(a&&e.hand){o=!0;for(let v of e.hand.values()){let f=t.getJointPose(v,n),g=this._getHandJoint(a,v);f!==null&&(g.matrix.fromArray(f.transform.matrix),g.matrix.decompose(g.position,g.rotation,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=f.radius),g.visible=f!==null}let h=a.joints["index-finger-tip"],d=a.joints["thumb-tip"],u=h.position.distanceTo(d.position),p=.02,m=.005;a.inputState.pinching&&u>p+m?(a.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!a.inputState.pinching&&u<=p-m&&(a.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else c!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,n),s!==null&&(c.matrix.fromArray(s.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,s.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(s.linearVelocity)):c.hasLinearVelocity=!1,s.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(s.angularVelocity)):c.hasAngularVelocity=!1));l!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&s!==null&&(r=s),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,this.dispatchEvent(Ld)))}return l!==null&&(l.visible=r!==null),c!==null&&(c.visible=s!==null),a!==null&&(a.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new Ot;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Ir=class i{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new Ce(e),this.density=t}clone(){return new i(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}};var Lr=class extends _t{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Et,this.environmentIntensity=1,this.environmentRotation=new Et,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}};var Jf=new U;var Kf=new U,$f=new U,Qf=new U,em=new ue,tm=new ue,nm=new Ne,im=new U,rm=new U,sm=new U,am=new ue,om=new ue,lm=new ue;var cm=new U,hm=new U;var um=new U,dm=new Ke,pm=new Ke,fm=new U,mm=new Ne,gm=new U,vm=new zt,_m=new Ne,xm=new Xn;var ym=new Ne,Mm=new Ne;var bm=new Ne,Sm=new Ne;var Tm=new en,wm=new Ne,Em=new qe,Am=new zt;var Uo=new U,Dd=new U,Ud=new Fe,ln=class{constructor(e=new U(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=Uo.subVectors(n,t).cross(Dd.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let n=e.delta(Uo),r=this.normal.dot(n);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let s=-(e.start.dot(this.normal)+this.constant)/r;return s<0||s>1?null:t.copy(e.start).addScaledVector(n,s)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Ud.getNormalMatrix(e),r=this.coplanarPoint(Uo).applyMatrix4(e),s=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},li=new zt,Nd=new ue(.5,.5),As=new U,qn=class{constructor(e=new ln,t=new ln,n=new ln,r=new ln,s=new ln,o=new ln){this.planes=[e,t,n,r,s,o]}set(e,t,n,r,s,o){let l=this.planes;return l[0].copy(e),l[1].copy(t),l[2].copy(n),l[3].copy(r),l[4].copy(s),l[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=2e3,n=!1){let r=this.planes,s=e.elements,o=s[0],l=s[1],c=s[2],a=s[3],h=s[4],d=s[5],u=s[6],p=s[7],m=s[8],v=s[9],f=s[10],g=s[11],x=s[12],y=s[13],S=s[14],R=s[15];if(r[0].setComponents(a-o,p-h,g-m,R-x).normalize(),r[1].setComponents(a+o,p+h,g+m,R+x).normalize(),r[2].setComponents(a+l,p+d,g+v,R+y).normalize(),r[3].setComponents(a-l,p-d,g-v,R-y).normalize(),n)r[4].setComponents(c,u,f,S).normalize(),r[5].setComponents(a-c,p-u,g-f,R-S).normalize();else if(r[4].setComponents(a-c,p-u,g-f,R-S).normalize(),t===In)r[5].setComponents(a+c,p+u,g+f,R+S).normalize();else{if(t!==wr)throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);r[5].setComponents(c,u,f,S).normalize()}return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),li.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),li.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(li)}intersectsSprite(e){li.center.set(0,0,0);let t=Nd.distanceTo(e.center);return li.radius=.7071067811865476+t,li.applyMatrix4(e.matrixWorld),this.intersectsSphere(li)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(As.x=r.normal.x>0?e.max.x:e.min.x,As.y=r.normal.y>0?e.max.y:e.min.y,As.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(As)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},an=new Ne,on=new qn,Ys=class i{constructor(){this.coordinateSystem=In}intersectsObject(e,t){if(!t.isArrayCamera||t.cameras.length===0)return!1;for(let n=0;n<t.cameras.length;n++){let r=t.cameras[n];if(an.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),on.setFromProjectionMatrix(an,r.coordinateSystem,r.reversedDepth),on.intersectsObject(e))return!0}return!1}intersectsSprite(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let n=0;n<t.cameras.length;n++){let r=t.cameras[n];if(an.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),on.setFromProjectionMatrix(an,r.coordinateSystem,r.reversedDepth),on.intersectsSprite(e))return!0}return!1}intersectsSphere(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let n=0;n<t.cameras.length;n++){let r=t.cameras[n];if(an.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),on.setFromProjectionMatrix(an,r.coordinateSystem,r.reversedDepth),on.intersectsSphere(e))return!0}return!1}intersectsBox(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let n=0;n<t.cameras.length;n++){let r=t.cameras[n];if(an.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),on.setFromProjectionMatrix(an,r.coordinateSystem,r.reversedDepth),on.intersectsBox(e))return!0}return!1}containsPoint(e,t){if(!t||!t.cameras||t.cameras.length===0)return!1;for(let n=0;n<t.cameras.length;n++){let r=t.cameras[n];if(an.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),on.setFromProjectionMatrix(an,r.coordinateSystem,r.reversedDepth),on.containsPoint(e))return!0}return!1}clone(){return new i}};var jo=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(e,t,n,r){let s=this.pool,o=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let l=s[this.index];o.push(l),this.index++,l.start=e,l.count=t,l.z=n,l.index=r}reset(){this.list.length=0,this.index=0}},Cm=new Ne,Rm=new Ce(1,1,1),Pm=new qn,Im=new Ys,Lm=new en,Dm=new zt,Um=new U,Nm=new U,Fm=new U,Om=new jo,Bm=new qe;var zm=new U,km=new U,Gm=new Ne,Vm=new Xn,Hm=new zt,Wm=new U,jm=new U;var Xm=new U,qm=new U;var Yn=class extends pn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Ce(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Wc=new Ne,Xo=new Xn,Cs=new zt,Rs=new U,fn=class extends _t{constructor(e=new je,t=new Yn){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let n=this.geometry,r=this.matrixWorld,s=e.params.Points.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Cs.copy(n.boundingSphere),Cs.applyMatrix4(r),Cs.radius+=s,e.ray.intersectsSphere(Cs)===!1)return;Wc.copy(r).invert(),Xo.copy(e.ray).applyMatrix4(Wc);let l=s/((this.scale.x+this.scale.y+this.scale.z)/3),c=l*l,a=n.index,h=n.attributes.position;if(a!==null)for(let d=Math.max(0,o.start),u=Math.min(a.count,o.start+o.count);d<u;d++){let p=a.getX(d);Rs.fromBufferAttribute(h,p),jc(Rs,p,c,r,e,t,this)}else for(let d=Math.max(0,o.start),u=Math.min(h.count,o.start+o.count);d<u;d++)Rs.fromBufferAttribute(h,d),jc(Rs,d,c,r,e,t,this)}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=n.length;r<s;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function jc(i,e,t,n,r,s,o){let l=Xo.distanceSqToPoint(i);if(l<t){let c=new U;Xo.closestPointToPoint(i,c),c.applyMatrix4(n);let a=r.ray.origin.distanceTo(c);if(a<r.near||a>r.far)return;s.push({distance:a,distanceToRay:Math.sqrt(l),point:c,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var kt=class extends Dt{constructor(e,t,n,r,s,o,l,c,a){super(e,t,n,r,s,o,l,c,a),this.isCanvasTexture=!0,this.needsUpdate=!0}},Dr=class extends Dt{constructor(e,t,n=1014,r,s,o,l=1003,c=1003,a,h=1026,d=1){if(h!==$r&&h!==1027)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");super({width:e,height:t,depth:d},r,s,o,l,c,h,n,a),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Wi(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},Ur=class extends Dt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Zs=class i extends je{constructor(e=1,t=1,n=4,r=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:n,radialSegments:r,heightSegments:s},t=Math.max(0,t),n=Math.max(1,Math.floor(n)),r=Math.max(3,Math.floor(r)),s=Math.max(1,Math.floor(s));let o=[],l=[],c=[],a=[],h=t/2,d=Math.PI/2*e,u=t,p=2*d+u,m=2*n+s,v=r+1,f=new U,g=new U;for(let x=0;x<=m;x++){let y=0,S=0,R=0,M=0;if(x<=n){let P=x/n,X=P*Math.PI/2;S=-h-e*Math.cos(X),R=e*Math.sin(X),M=-e*Math.cos(X),y=P*d}else if(x<=n+s){let P=(x-n)/s;S=P*t-h,R=e,M=0,y=d+P*u}else{let P=(x-n-s)/n,X=P*Math.PI/2;S=h+e*Math.sin(X),R=e*Math.cos(X),M=e*Math.sin(X),y=d+u+P*d}let I=Math.max(0,Math.min(1,y/p)),L=0;x===0?L=.5/r:x===m&&(L=-.5/r);for(let P=0;P<=r;P++){let X=P/r,J=X*Math.PI*2,G=Math.sin(J),te=Math.cos(J);g.x=-R*te,g.y=S,g.z=R*G,l.push(g.x,g.y,g.z),f.set(-R*te,M,R*G),f.normalize(),c.push(f.x,f.y,f.z),a.push(X+L,I)}if(x>0){let P=(x-1)*v;for(let X=0;X<r;X++){let J=P+X,G=P+X+1,te=x*v+X,O=x*v+X+1;o.push(J,G,te),o.push(G,O,te)}}}this.setIndex(o),this.setAttribute("position",new Se(l,3)),this.setAttribute("normal",new Se(c,3)),this.setAttribute("uv",new Se(a,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}},Js=class i extends je{constructor(e=1,t=32,n=0,r=2*Math.PI){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:r},t=Math.max(3,t);let s=[],o=[],l=[],c=[],a=new U,h=new ue;o.push(0,0,0),l.push(0,0,1),c.push(.5,.5);for(let d=0,u=3;d<=t;d++,u+=3){let p=n+d/t*r;a.x=e*Math.cos(p),a.y=e*Math.sin(p),o.push(a.x,a.y,a.z),l.push(0,0,1),h.x=(o[u]/e+1)/2,h.y=(o[u+1]/e+1)/2,c.push(h.x,h.y)}for(let d=1;d<=t;d++)s.push(d,d+1,0);this.setIndex(s),this.setAttribute("position",new Se(o,3)),this.setAttribute("normal",new Se(l,3)),this.setAttribute("uv",new Se(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.segments,e.thetaStart,e.thetaLength)}},ui=class i extends je{constructor(e=1,t=1,n=1,r=32,s=1,o=!1,l=0,c=2*Math.PI){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:s,openEnded:o,thetaStart:l,thetaLength:c};let a=this;r=Math.floor(r),s=Math.floor(s);let h=[],d=[],u=[],p=[],m=0,v=[],f=n/2,g=0;function x(y){let S=m,R=new ue,M=new U,I=0,L=y===!0?e:t,P=y===!0?1:-1;for(let J=1;J<=r;J++)d.push(0,f*P,0),u.push(0,P,0),p.push(.5,.5),m++;let X=m;for(let J=0;J<=r;J++){let G=J/r*c+l,te=Math.cos(G),O=Math.sin(G);M.x=L*O,M.y=f*P,M.z=L*te,d.push(M.x,M.y,M.z),u.push(0,P,0),R.x=.5*te+.5,R.y=.5*O*P+.5,p.push(R.x,R.y),m++}for(let J=0;J<r;J++){let G=S+J,te=X+J;y===!0?h.push(te,te+1,G):h.push(te+1,te,G),I+=3}a.addGroup(g,I,y===!0?1:2),g+=I}(function(){let y=new U,S=new U,R=0,M=(t-e)/n;for(let I=0;I<=s;I++){let L=[],P=I/s,X=P*(t-e)+e;for(let J=0;J<=r;J++){let G=J/r,te=G*c+l,O=Math.sin(te),N=Math.cos(te);S.x=X*O,S.y=-P*n+f,S.z=X*N,d.push(S.x,S.y,S.z),y.set(O,M,N).normalize(),u.push(y.x,y.y,y.z),p.push(G,1-P),L.push(m++)}v.push(L)}for(let I=0;I<r;I++)for(let L=0;L<s;L++){let P=v[L][I],X=v[L+1][I],J=v[L+1][I+1],G=v[L][I+1];(e>0||L!==0)&&(h.push(P,X,G),R+=3),(t>0||L!==s-1)&&(h.push(X,J,G),R+=3)}a.addGroup(g,R,0),g+=R})(),o===!1&&(e>0&&x(!0),t>0&&x(!1)),this.setIndex(h),this.setAttribute("position",new Se(d,3)),this.setAttribute("normal",new Se(u,3)),this.setAttribute("uv",new Se(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Ks=class i extends ui{constructor(e=1,t=1,n=32,r=1,s=!1,o=0,l=2*Math.PI){super(0,e,t,n,r,s,o,l),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:r,openEnded:s,thetaStart:o,thetaLength:l}}static fromJSON(e){return new i(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Zn=class i extends je{constructor(e=[],t=[],n=1,r=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:r};let s=[],o=[];function l(p,m,v,f){let g=f+1,x=[];for(let y=0;y<=g;y++){x[y]=[];let S=p.clone().lerp(v,y/g),R=m.clone().lerp(v,y/g),M=g-y;for(let I=0;I<=M;I++)x[y][I]=I===0&&y===g?S:S.clone().lerp(R,I/M)}for(let y=0;y<g;y++)for(let S=0;S<2*(g-y)-1;S++){let R=Math.floor(S/2);S%2==0?(c(x[y][R+1]),c(x[y+1][R]),c(x[y][R])):(c(x[y][R+1]),c(x[y+1][R+1]),c(x[y+1][R]))}}function c(p){s.push(p.x,p.y,p.z)}function a(p,m){let v=3*p;m.x=e[v+0],m.y=e[v+1],m.z=e[v+2]}function h(p,m,v,f){f<0&&p.x===1&&(o[m]=p.x-1),v.x===0&&v.z===0&&(o[m]=f/2/Math.PI+.5)}function d(p){return Math.atan2(p.z,-p.x)}function u(p){return Math.atan2(-p.y,Math.sqrt(p.x*p.x+p.z*p.z))}(function(p){let m=new U,v=new U,f=new U;for(let g=0;g<t.length;g+=3)a(t[g+0],m),a(t[g+1],v),a(t[g+2],f),l(m,v,f,p)})(r),(function(p){let m=new U;for(let v=0;v<s.length;v+=3)m.x=s[v+0],m.y=s[v+1],m.z=s[v+2],m.normalize().multiplyScalar(p),s[v+0]=m.x,s[v+1]=m.y,s[v+2]=m.z})(n),(function(){let p=new U;for(let m=0;m<s.length;m+=3){p.x=s[m+0],p.y=s[m+1],p.z=s[m+2];let v=d(p)/2/Math.PI+.5,f=u(p)/Math.PI+.5;o.push(v,1-f)}(function(){let m=new U,v=new U,f=new U,g=new U,x=new ue,y=new ue,S=new ue;for(let R=0,M=0;R<s.length;R+=9,M+=6){m.set(s[R+0],s[R+1],s[R+2]),v.set(s[R+3],s[R+4],s[R+5]),f.set(s[R+6],s[R+7],s[R+8]),x.set(o[M+0],o[M+1]),y.set(o[M+2],o[M+3]),S.set(o[M+4],o[M+5]),g.copy(m).add(v).add(f).divideScalar(3);let I=d(g);h(x,M+0,m,I),h(y,M+2,v,I),h(S,M+4,f,I)}})(),(function(){for(let m=0;m<o.length;m+=6){let v=o[m+0],f=o[m+2],g=o[m+4],x=Math.max(v,f,g),y=Math.min(v,f,g);x>.9&&y<.1&&(v<.2&&(o[m+0]+=1),f<.2&&(o[m+2]+=1),g<.2&&(o[m+4]+=1))}})()})(),this.setAttribute("position",new Se(s,3)),this.setAttribute("normal",new Se(s.slice(),3)),this.setAttribute("uv",new Se(o,2)),r===0?this.computeVertexNormals():this.normalizeNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.vertices,e.indices,e.radius,e.details)}},Yi=class i extends Zn{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=1/n;super([-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-r,-n,0,-r,n,0,r,-n,0,r,n,-r,-n,0,-r,n,0,r,-n,0,r,n,0,-n,0,-r,n,0,-r,-n,0,r,n,0,r],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],e,t),this.type="DodecahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},Ps=new U,Is=new U,No=new U,Ls=new Rn,$s=class extends je{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let r=Math.pow(10,4),s=Math.cos(Bs*t),o=e.getIndex(),l=e.getAttribute("position"),c=o?o.count:l.count,a=[0,0,0],h=["a","b","c"],d=new Array(3),u={},p=[];for(let m=0;m<c;m+=3){o?(a[0]=o.getX(m),a[1]=o.getX(m+1),a[2]=o.getX(m+2)):(a[0]=m,a[1]=m+1,a[2]=m+2);let{a:v,b:f,c:g}=Ls;if(v.fromBufferAttribute(l,a[0]),f.fromBufferAttribute(l,a[1]),g.fromBufferAttribute(l,a[2]),Ls.getNormal(No),d[0]=`${Math.round(v.x*r)},${Math.round(v.y*r)},${Math.round(v.z*r)}`,d[1]=`${Math.round(f.x*r)},${Math.round(f.y*r)},${Math.round(f.z*r)}`,d[2]=`${Math.round(g.x*r)},${Math.round(g.y*r)},${Math.round(g.z*r)}`,d[0]!==d[1]&&d[1]!==d[2]&&d[2]!==d[0])for(let x=0;x<3;x++){let y=(x+1)%3,S=d[x],R=d[y],M=Ls[h[x]],I=Ls[h[y]],L=`${S}_${R}`,P=`${R}_${S}`;P in u&&u[P]?(No.dot(u[P].normal)<=s&&(p.push(M.x,M.y,M.z),p.push(I.x,I.y,I.z)),u[P]=null):L in u||(u[L]={index0:a[x],index1:a[y],normal:No.clone()})}}for(let m in u)if(u[m]){let{index0:v,index1:f}=u[m];Ps.fromBufferAttribute(l,v),Is.fromBufferAttribute(l,f),p.push(Ps.x,Ps.y,Ps.z),p.push(Is.x,Is.y,Is.z)}this.setAttribute("position",new Se(p,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}},Gt=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){console.warn("THREE.Curve: .getPoint() not implemented.")}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,r=this.getPoint(0),s=0;t.push(0);for(let o=1;o<=e;o++)n=this.getPoint(o/e),s+=n.distanceTo(r),t.push(s),r=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),r=0,s=n.length,o;o=t||e*n[s-1];let l,c=0,a=s-1;for(;c<=a;)if(r=Math.floor(c+(a-c)/2),l=n[r]-o,l<0)c=r+1;else{if(!(l>0)){a=r;break}a=r-1}if(r=a,n[r]===o)return r/(s-1);let h=n[r];return(r+(o-h)/(n[r+1]-h))/(s-1)}getTangent(e,t){let r=e-1e-4,s=e+1e-4;r<0&&(r=0),s>1&&(s=1);let o=this.getPoint(r),l=this.getPoint(s),c=t||(o.isVector2?new ue:new U);return c.copy(l).sub(o).normalize(),c}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new U,r=[],s=[],o=[],l=new U,c=new Ne;for(let p=0;p<=e;p++){let m=p/e;r[p]=this.getTangentAt(m,new U)}s[0]=new U,o[0]=new U;let a=Number.MAX_VALUE,h=Math.abs(r[0].x),d=Math.abs(r[0].y),u=Math.abs(r[0].z);h<=a&&(a=h,n.set(1,0,0)),d<=a&&(a=d,n.set(0,1,0)),u<=a&&n.set(0,0,1),l.crossVectors(r[0],n).normalize(),s[0].crossVectors(r[0],l),o[0].crossVectors(r[0],s[0]);for(let p=1;p<=e;p++){if(s[p]=s[p-1].clone(),o[p]=o[p-1].clone(),l.crossVectors(r[p-1],r[p]),l.length()>Number.EPSILON){l.normalize();let m=Math.acos(Ge(r[p-1].dot(r[p]),-1,1));s[p].applyMatrix4(c.makeRotationAxis(l,m))}o[p].crossVectors(r[p],s[p])}if(t===!0){let p=Math.acos(Ge(s[0].dot(s[e]),-1,1));p/=e,r[0].dot(l.crossVectors(s[0],s[e]))>0&&(p=-p);for(let m=1;m<=e;m++)s[m].applyMatrix4(c.makeRotationAxis(r[m],p*m)),o[m].crossVectors(r[m],s[m])}return{tangents:r,normals:s,binormals:o}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},Zi=class extends Gt{constructor(e=0,t=0,n=1,r=1,s=0,o=2*Math.PI,l=!1,c=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=r,this.aStartAngle=s,this.aEndAngle=o,this.aClockwise=l,this.aRotation=c}getPoint(e,t=new ue){let n=t,r=2*Math.PI,s=this.aEndAngle-this.aStartAngle,o=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=r;for(;s>r;)s-=r;s<Number.EPSILON&&(s=o?0:r),this.aClockwise!==!0||o||(s===r?s=-r:s-=r);let l=this.aStartAngle+e*s,c=this.aX+this.xRadius*Math.cos(l),a=this.aY+this.yRadius*Math.sin(l);if(this.aRotation!==0){let h=Math.cos(this.aRotation),d=Math.sin(this.aRotation),u=c-this.aX,p=a-this.aY;c=u*h-p*d+this.aX,a=u*d+p*h+this.aY}return n.set(c,a)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Qs=class extends Zi{constructor(e,t,n,r,s,o){super(e,t,n,n,r,s,o),this.isArcCurve=!0,this.type="ArcCurve"}};function Hl(){let i=0,e=0,t=0,n=0;function r(s,o,l,c){i=s,e=l,t=-3*s+3*o-2*l-c,n=2*s-2*o+l+c}return{initCatmullRom:function(s,o,l,c,a){r(o,l,a*(l-s),a*(c-o))},initNonuniformCatmullRom:function(s,o,l,c,a,h,d){let u=(o-s)/a-(l-s)/(a+h)+(l-o)/h,p=(l-o)/h-(c-o)/(h+d)+(c-l)/d;u*=h,p*=h,r(o,l,u,p)},calc:function(s){let o=s*s;return i+e*s+t*o+n*(o*s)}}}var Ds=new U,Fo=new Hl,Oo=new Hl,Bo=new Hl,Ji=class extends Gt{constructor(e=[],t=!1,n="centripetal",r=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=r}getPoint(e,t=new U){let n=t,r=this.points,s=r.length,o=(s-(this.closed?0:1))*e,l,c,a=Math.floor(o),h=o-a;this.closed?a+=a>0?0:(Math.floor(Math.abs(a)/s)+1)*s:h===0&&a===s-1&&(a=s-2,h=1),this.closed||a>0?l=r[(a-1)%s]:(Ds.subVectors(r[0],r[1]).add(r[0]),l=Ds);let d=r[a%s],u=r[(a+1)%s];if(this.closed||a+2<s?c=r[(a+2)%s]:(Ds.subVectors(r[s-1],r[s-2]).add(r[s-1]),c=Ds),this.curveType==="centripetal"||this.curveType==="chordal"){let p=this.curveType==="chordal"?.5:.25,m=Math.pow(l.distanceToSquared(d),p),v=Math.pow(d.distanceToSquared(u),p),f=Math.pow(u.distanceToSquared(c),p);v<1e-4&&(v=1),m<1e-4&&(m=v),f<1e-4&&(f=v),Fo.initNonuniformCatmullRom(l.x,d.x,u.x,c.x,m,v,f),Oo.initNonuniformCatmullRom(l.y,d.y,u.y,c.y,m,v,f),Bo.initNonuniformCatmullRom(l.z,d.z,u.z,c.z,m,v,f)}else this.curveType==="catmullrom"&&(Fo.initCatmullRom(l.x,d.x,u.x,c.x,this.tension),Oo.initCatmullRom(l.y,d.y,u.y,c.y,this.tension),Bo.initCatmullRom(l.z,d.z,u.z,c.z,this.tension));return n.set(Fo.calc(h),Oo.calc(h),Bo.calc(h)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(r.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let r=this.points[t];e.points.push(r.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(new U().fromArray(r))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function Xc(i,e,t,n,r){let s=.5*(n-e),o=.5*(r-t),l=i*i;return(2*t-2*n+s+o)*(i*l)+(-3*t+3*n-2*s-o)*l+s*i+t}function Mr(i,e,t,n){return(function(r,s){let o=1-r;return o*o*s})(i,e)+(function(r,s){return 2*(1-r)*r*s})(i,t)+(function(r,s){return r*r*s})(i,n)}function br(i,e,t,n,r){return(function(s,o){let l=1-s;return l*l*l*o})(i,e)+(function(s,o){let l=1-s;return 3*l*l*s*o})(i,t)+(function(s,o){return 3*(1-s)*s*s*o})(i,n)+(function(s,o){return s*s*s*o})(i,r)}var Nr=class extends Gt{constructor(e=new ue,t=new ue,n=new ue,r=new ue){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new ue){let n=t,r=this.v0,s=this.v1,o=this.v2,l=this.v3;return n.set(br(e,r.x,s.x,o.x,l.x),br(e,r.y,s.y,o.y,l.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},ea=class extends Gt{constructor(e=new U,t=new U,n=new U,r=new U){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new U){let n=t,r=this.v0,s=this.v1,o=this.v2,l=this.v3;return n.set(br(e,r.x,s.x,o.x,l.x),br(e,r.y,s.y,o.y,l.y),br(e,r.z,s.z,o.z,l.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Fr=class extends Gt{constructor(e=new ue,t=new ue){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new ue){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new ue){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ta=class extends Gt{constructor(e=new U,t=new U){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new U){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new U){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Or=class extends Gt{constructor(e=new ue,t=new ue,n=new ue){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new ue){let n=t,r=this.v0,s=this.v1,o=this.v2;return n.set(Mr(e,r.x,s.x,o.x),Mr(e,r.y,s.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Br=class extends Gt{constructor(e=new U,t=new U,n=new U){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new U){let n=t,r=this.v0,s=this.v1,o=this.v2;return n.set(Mr(e,r.x,s.x,o.x),Mr(e,r.y,s.y,o.y),Mr(e,r.z,s.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},zr=class extends Gt{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new ue){let n=t,r=this.points,s=(r.length-1)*e,o=Math.floor(s),l=s-o,c=r[o===0?o:o-1],a=r[o],h=r[o>r.length-2?r.length-1:o+1],d=r[o>r.length-3?r.length-1:o+2];return n.set(Xc(l,c.x,a.x,h.x,d.x),Xc(l,c.y,a.y,h.y,d.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let r=this.points[t];e.points.push(r.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(new ue().fromArray(r))}return this}},na=Object.freeze({__proto__:null,ArcCurve:Qs,CatmullRomCurve3:Ji,CubicBezierCurve:Nr,CubicBezierCurve3:ea,EllipseCurve:Zi,LineCurve:Fr,LineCurve3:ta,QuadraticBezierCurve:Or,QuadraticBezierCurve3:Br,SplineCurve:zr}),ia=class extends Gt{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new na[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),r=this.getCurveLengths(),s=0;for(;s<r.length;){if(r[s]>=n){let o=r[s]-n,l=this.curves[s],c=l.getLength(),a=c===0?0:1-o/c;return l.getPointAt(a,t)}s++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,r=this.curves.length;n<r;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let r=0,s=this.curves;r<s.length;r++){let o=s[r],l=o.isEllipseCurve?2*e:o.isLineCurve||o.isLineCurve3?1:o.isSplineCurve?e*o.points.length:e,c=o.getPoints(l);for(let a=0;a<c.length;a++){let h=c[a];n&&n.equals(h)||(t.push(h),n=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let r=e.curves[t];this.curves.push(r.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let r=this.curves[t];e.curves.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let r=e.curves[t];this.curves.push(new na[r.type]().fromJSON(r))}return this}},kr=class extends ia{constructor(e){super(),this.type="Path",this.currentPoint=new ue,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new Fr(this.currentPoint.clone(),new ue(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,r){let s=new Or(this.currentPoint.clone(),new ue(e,t),new ue(n,r));return this.curves.push(s),this.currentPoint.set(n,r),this}bezierCurveTo(e,t,n,r,s,o){let l=new Nr(this.currentPoint.clone(),new ue(e,t),new ue(n,r),new ue(s,o));return this.curves.push(l),this.currentPoint.set(s,o),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new zr(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,r,s,o){let l=this.currentPoint.x,c=this.currentPoint.y;return this.absarc(e+l,t+c,n,r,s,o),this}absarc(e,t,n,r,s,o){return this.absellipse(e,t,n,n,r,s,o),this}ellipse(e,t,n,r,s,o,l,c){let a=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+a,t+h,n,r,s,o,l,c),this}absellipse(e,t,n,r,s,o,l,c){let a=new Zi(e,t,n,r,s,o,l,c);if(this.curves.length>0){let d=a.getPoint(0);d.equals(this.currentPoint)||this.lineTo(d.x,d.y)}this.curves.push(a);let h=a.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Gr=class extends kr{constructor(e){super(e),this.uuid=sr(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,r=this.holes.length;n<r;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let r=e.holes[t];this.holes.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let r=this.holes[t];e.holes.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let r=e.holes[t];this.holes.push(new kr().fromJSON(r))}return this}};function Fd(i,e,t=2){let n=e&&e.length,r=n?e[0]*t:i.length,s=qc(i,0,r,t,!0),o=[];if(!s||s.next===s.prev)return o;let l,c,a;if(n&&(s=(function(h,d,u,p){let m=[];for(let v=0,f=d.length;v<f;v++){let g=qc(h,d[v]*p,v<f-1?d[v+1]*p:h.length,p,!1);g===g.next&&(g.steiner=!0),m.push(Wd(g))}m.sort(Gd);for(let v=0;v<m.length;v++)u=Vd(m[v],u);return u})(i,e,s,t)),i.length>80*t){l=1/0,c=1/0;let h=-1/0,d=-1/0;for(let u=t;u<r;u+=t){let p=i[u],m=i[u+1];p<l&&(l=p),m<c&&(c=m),p>h&&(h=p),m>d&&(d=m)}a=Math.max(h-l,d-c),a=a!==0?32767/a:0}return Vr(s,o,t,l,c,a,0),o}function qc(i,e,t,n,r){let s;if(r===(function(o,l,c,a){let h=0;for(let d=l,u=c-a;d<c;d+=a)h+=(o[u]-o[d])*(o[d+1]+o[u+1]),u=d;return h})(i,e,t,n)>0)for(let o=e;o<t;o+=n)s=Yc(o/n|0,i[o],i[o+1],s);else for(let o=t-n;o>=e;o-=n)s=Yc(o/n|0,i[o],i[o+1],s);return s&&Ki(s,s.next)&&(Wr(s),s=s.next),s}function di(i,e){if(!i)return i;e||(e=i);let t,n=i;do if(t=!1,n.steiner||!Ki(n,n.next)&&it(n.prev,n,n.next)!==0)n=n.next;else{if(Wr(n),n=e=n.prev,n===n.next)break;t=!0}while(t||n!==e);return e}function Vr(i,e,t,n,r,s,o){if(!i)return;!o&&s&&(function(c,a,h,d){let u=c;do u.z===0&&(u.z=qo(u.x,u.y,a,h,d)),u.prevZ=u.prev,u.nextZ=u.next,u=u.next;while(u!==c);u.prevZ.nextZ=null,u.prevZ=null,(function(p){let m,v=1;do{let f,g=p;p=null;let x=null;for(m=0;g;){m++;let y=g,S=0;for(let M=0;M<v&&(S++,y=y.nextZ,y);M++);let R=v;for(;S>0||R>0&&y;)S!==0&&(R===0||!y||g.z<=y.z)?(f=g,g=g.nextZ,S--):(f=y,y=y.nextZ,R--),x?x.nextZ=f:p=f,f.prevZ=x,x=f;g=y}x.nextZ=null,v*=2}while(m>1)})(u)})(i,n,r,s);let l=i;for(;i.prev!==i.next;){let c=i.prev,a=i.next;if(s?Bd(i,n,r,s):Od(i))e.push(c.i,i.i,a.i),Wr(i),i=a.next,l=a.next;else if((i=a)===l){o?o===1?Vr(i=zd(di(i),e),e,t,n,r,s,2):o===2&&kd(i,e,t,n,r,s):Vr(di(i),e,t,n,r,s,1);break}}}function Od(i){let e=i.prev,t=i,n=i.next;if(it(e,t,n)>=0)return!1;let r=e.x,s=t.x,o=n.x,l=e.y,c=t.y,a=n.y,h=Math.min(r,s,o),d=Math.min(l,c,a),u=Math.max(r,s,o),p=Math.max(l,c,a),m=n.next;for(;m!==e;){if(m.x>=h&&m.x<=u&&m.y>=d&&m.y<=p&&yr(r,l,s,c,o,a,m.x,m.y)&&it(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function Bd(i,e,t,n){let r=i.prev,s=i,o=i.next;if(it(r,s,o)>=0)return!1;let l=r.x,c=s.x,a=o.x,h=r.y,d=s.y,u=o.y,p=Math.min(l,c,a),m=Math.min(h,d,u),v=Math.max(l,c,a),f=Math.max(h,d,u),g=qo(p,m,e,t,n),x=qo(v,f,e,t,n),y=i.prevZ,S=i.nextZ;for(;y&&y.z>=g&&S&&S.z<=x;){if(y.x>=p&&y.x<=v&&y.y>=m&&y.y<=f&&y!==r&&y!==o&&yr(l,h,c,d,a,u,y.x,y.y)&&it(y.prev,y,y.next)>=0||(y=y.prevZ,S.x>=p&&S.x<=v&&S.y>=m&&S.y<=f&&S!==r&&S!==o&&yr(l,h,c,d,a,u,S.x,S.y)&&it(S.prev,S,S.next)>=0))return!1;S=S.nextZ}for(;y&&y.z>=g;){if(y.x>=p&&y.x<=v&&y.y>=m&&y.y<=f&&y!==r&&y!==o&&yr(l,h,c,d,a,u,y.x,y.y)&&it(y.prev,y,y.next)>=0)return!1;y=y.prevZ}for(;S&&S.z<=x;){if(S.x>=p&&S.x<=v&&S.y>=m&&S.y<=f&&S!==r&&S!==o&&yr(l,h,c,d,a,u,S.x,S.y)&&it(S.prev,S,S.next)>=0)return!1;S=S.nextZ}return!0}function zd(i,e){let t=i;do{let n=t.prev,r=t.next.next;!Ki(n,r)&&eu(n,t,t.next,r)&&Hr(n,r)&&Hr(r,n)&&(e.push(n.i,t.i,r.i),Wr(t),Wr(t.next),t=i=r),t=t.next}while(t!==i);return di(t)}function kd(i,e,t,n,r,s){let o=i;do{let l=o.next.next;for(;l!==o.prev;){if(o.i!==l.i&&jd(o,l)){let c=tu(o,l);return o=di(o,o.next),c=di(c,c.next),Vr(o,e,t,n,r,s,0),void Vr(c,e,t,n,r,s,0)}l=l.next}o=o.next}while(o!==i)}function Gd(i,e){let t=i.x-e.x;return t===0&&(t=i.y-e.y,t===0)&&(t=(i.next.y-i.y)/(i.next.x-i.x)-(e.next.y-e.y)/(e.next.x-e.x)),t}function Vd(i,e){let t=(function(r,s){let o=s,l=r.x,c=r.y,a,h=-1/0;if(Ki(r,o))return o;do{if(Ki(r,o.next))return o.next;if(c<=o.y&&c>=o.next.y&&o.next.y!==o.y){let v=o.x+(c-o.y)*(o.next.x-o.x)/(o.next.y-o.y);if(v<=l&&v>h&&(h=v,a=o.x<o.next.x?o:o.next,v===l))return a}o=o.next}while(o!==s);if(!a)return null;let d=a,u=a.x,p=a.y,m=1/0;o=a;do{if(l>=o.x&&o.x>=u&&l!==o.x&&Qh(c<p?l:h,c,u,p,c<p?h:l,c,o.x,o.y)){let v=Math.abs(c-o.y)/(l-o.x);Hr(o,r)&&(v<m||v===m&&(o.x>a.x||o.x===a.x&&Hd(a,o)))&&(a=o,m=v)}o=o.next}while(o!==d);return a})(i,e);if(!t)return e;let n=tu(t,i);return di(n,n.next),di(t,t.next)}function Hd(i,e){return it(i.prev,i,e.prev)<0&&it(e.next,i,i.next)<0}function qo(i,e,t,n,r){return(i=1431655765&((i=858993459&((i=252645135&((i=16711935&((i=(i-t)*r|0)|i<<8))|i<<4))|i<<2))|i<<1))|(e=1431655765&((e=858993459&((e=252645135&((e=16711935&((e=(e-n)*r|0)|e<<8))|e<<4))|e<<2))|e<<1))<<1}function Wd(i){let e=i,t=i;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==i);return t}function Qh(i,e,t,n,r,s,o,l){return(r-o)*(e-l)>=(i-o)*(s-l)&&(i-o)*(n-l)>=(t-o)*(e-l)&&(t-o)*(s-l)>=(r-o)*(n-l)}function yr(i,e,t,n,r,s,o,l){return!(i===o&&e===l)&&Qh(i,e,t,n,r,s,o,l)}function jd(i,e){return i.next.i!==e.i&&i.prev.i!==e.i&&!(function(t,n){let r=t;do{if(r.i!==t.i&&r.next.i!==t.i&&r.i!==n.i&&r.next.i!==n.i&&eu(r,r.next,t,n))return!0;r=r.next}while(r!==t);return!1})(i,e)&&(Hr(i,e)&&Hr(e,i)&&(function(t,n){let r=t,s=!1,o=(t.x+n.x)/2,l=(t.y+n.y)/2;do r.y>l!=r.next.y>l&&r.next.y!==r.y&&o<(r.next.x-r.x)*(l-r.y)/(r.next.y-r.y)+r.x&&(s=!s),r=r.next;while(r!==t);return s})(i,e)&&(it(i.prev,i,e.prev)||it(i,e.prev,e))||Ki(i,e)&&it(i.prev,i,i.next)>0&&it(e.prev,e,e.next)>0)}function it(i,e,t){return(e.y-i.y)*(t.x-e.x)-(e.x-i.x)*(t.y-e.y)}function Ki(i,e){return i.x===e.x&&i.y===e.y}function eu(i,e,t,n){let r=Ns(it(i,e,t)),s=Ns(it(i,e,n)),o=Ns(it(t,n,i)),l=Ns(it(t,n,e));return r!==s&&o!==l||!(r!==0||!Us(i,t,e))||!(s!==0||!Us(i,n,e))||!(o!==0||!Us(t,i,n))||!(l!==0||!Us(t,e,n))}function Us(i,e,t){return e.x<=Math.max(i.x,t.x)&&e.x>=Math.min(i.x,t.x)&&e.y<=Math.max(i.y,t.y)&&e.y>=Math.min(i.y,t.y)}function Ns(i){return i>0?1:i<0?-1:0}function Hr(i,e){return it(i.prev,i,i.next)<0?it(i,e,i.next)>=0&&it(i,i.prev,e)>=0:it(i,e,i.prev)<0||it(i,i.next,e)<0}function tu(i,e){let t=Yo(i.i,i.x,i.y),n=Yo(e.i,e.x,e.y),r=i.next,s=e.prev;return i.next=e,e.prev=i,t.next=r,r.prev=t,n.next=t,t.prev=n,s.next=n,n.prev=s,n}function Yc(i,e,t,n){let r=Yo(i,e,t);return n?(r.next=n.next,r.prev=n,n.next.prev=r,n.next=r):(r.prev=r,r.next=r),r}function Wr(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function Yo(i,e,t){return{i,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}var Zo=class{static triangulate(e,t,n=2){return Fd(e,t,n)}},cn=class i{static area(e){let t=e.length,n=0;for(let r=t-1,s=0;s<t;r=s++)n+=e[r].x*e[s].y-e[s].x*e[r].y;return .5*n}static isClockWise(e){return i.area(e)<0}static triangulateShape(e,t){let n=[],r=[],s=[];Zc(e),Jc(n,e);let o=e.length;t.forEach(Zc);for(let c=0;c<t.length;c++)r.push(o),o+=t[c].length,Jc(n,t[c]);let l=Zo.triangulate(n,r);for(let c=0;c<l.length;c+=3)s.push(l.slice(c,c+3));return s}};function Zc(i){let e=i.length;e>2&&i[e-1].equals(i[0])&&i.pop()}function Jc(i,e){for(let t=0;t<e.length;t++)i.push(e[t].x),i.push(e[t].y)}var ra=class i extends je{constructor(e=new Gr([new ue(.5,.5),new ue(-.5,.5),new ue(-.5,-.5),new ue(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,r=[],s=[];for(let l=0,c=e.length;l<c;l++)o(e[l]);function o(l){let c=[],a=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,d=t.depth!==void 0?t.depth:1,u=t.bevelEnabled===void 0||t.bevelEnabled,p=t.bevelThickness!==void 0?t.bevelThickness:.2,m=t.bevelSize!==void 0?t.bevelSize:p-.1,v=t.bevelOffset!==void 0?t.bevelOffset:0,f=t.bevelSegments!==void 0?t.bevelSegments:3,g=t.extrudePath,x=t.UVGenerator!==void 0?t.UVGenerator:Xd,y,S,R,M,I,L=!1;g&&(y=g.getSpacedPoints(h),L=!0,u=!1,S=g.computeFrenetFrames(h,!1),R=new U,M=new U,I=new U),u||(f=0,p=0,m=0,v=0);let P=l.extractPoints(a),X=P.shape,J=P.holes;if(!cn.isClockWise(X)){X=X.reverse();for(let T=0,_=J.length;T<_;T++){let b=J[T];cn.isClockWise(b)&&(J[T]=b.reverse())}}function G(T){let _=10000000000000001e-36,b=T[0];for(let A=1;A<=T.length;A++){let w=A%T.length,k=T[w],F=k.x-b.x,z=k.y-b.y,W=F*F+z*z,ie=Math.max(Math.abs(k.x),Math.abs(k.y),Math.abs(b.x),Math.abs(b.y));W<=_*ie*ie?(T.splice(w,1),A--):b=k}}G(X),J.forEach(G);let te=J.length,O=X;for(let T=0;T<te;T++){let _=J[T];X=X.concat(_)}function N(T,_,b){return _||console.error("THREE.ExtrudeGeometry: vec does not exist"),T.clone().addScaledVector(_,b)}let B=X.length;function q(T,_,b){let A,w,k,F=T.x-_.x,z=T.y-_.y,W=b.x-T.x,ie=b.y-T.y,Q=F*F+z*z,he=F*ie-z*W;if(Math.abs(he)>Number.EPSILON){let me=Math.sqrt(Q),ge=Math.sqrt(W*W+ie*ie),_e=_.x-z/me,Ee=_.y+F/me,Te=((b.x-ie/ge-_e)*ie-(b.y+W/ge-Ee)*W)/(F*ie-z*W);A=_e+F*Te-T.x,w=Ee+z*Te-T.y;let fe=A*A+w*w;if(fe<=2)return new ue(A,w);k=Math.sqrt(fe/2)}else{let me=!1;F>Number.EPSILON?W>Number.EPSILON&&(me=!0):F<-Number.EPSILON?W<-Number.EPSILON&&(me=!0):Math.sign(z)===Math.sign(ie)&&(me=!0),me?(A=-z,w=F,k=Math.sqrt(Q)):(A=F,w=z,k=Math.sqrt(Q/2))}return new ue(A/k,w/k)}let Z=[];for(let T=0,_=O.length,b=_-1,A=T+1;T<_;T++,b++,A++)b===_&&(b=0),A===_&&(A=0),Z[T]=q(O[T],O[b],O[A]);let re=[],ae,de,Y=Z.concat();for(let T=0,_=te;T<_;T++){let b=J[T];ae=[];for(let A=0,w=b.length,k=w-1,F=A+1;A<w;A++,k++,F++)k===w&&(k=0),F===w&&(F=0),ae[A]=q(b[A],b[k],b[F]);re.push(ae),Y=Y.concat(ae)}if(f===0)de=cn.triangulateShape(O,J);else{let T=[],_=[];for(let b=0;b<f;b++){let A=b/f,w=p*Math.cos(A*Math.PI/2),k=m*Math.sin(A*Math.PI/2)+v;for(let F=0,z=O.length;F<z;F++){let W=N(O[F],Z[F],k);le(W.x,W.y,-w),A===0&&T.push(W)}for(let F=0,z=te;F<z;F++){let W=J[F];ae=re[F];let ie=[];for(let Q=0,he=W.length;Q<he;Q++){let me=N(W[Q],ae[Q],k);le(me.x,me.y,-w),A===0&&ie.push(me)}A===0&&_.push(ie)}}de=cn.triangulateShape(T,_)}let H=de.length,K=m+v;for(let T=0;T<B;T++){let _=u?N(X[T],Y[T],K):X[T];L?(M.copy(S.normals[0]).multiplyScalar(_.x),R.copy(S.binormals[0]).multiplyScalar(_.y),I.copy(y[0]).add(M).add(R),le(I.x,I.y,I.z)):le(_.x,_.y,0)}for(let T=1;T<=h;T++)for(let _=0;_<B;_++){let b=u?N(X[_],Y[_],K):X[_];L?(M.copy(S.normals[T]).multiplyScalar(b.x),R.copy(S.binormals[T]).multiplyScalar(b.y),I.copy(y[T]).add(M).add(R),le(I.x,I.y,I.z)):le(b.x,b.y,d/h*T)}for(let T=f-1;T>=0;T--){let _=T/f,b=p*Math.cos(_*Math.PI/2),A=m*Math.sin(_*Math.PI/2)+v;for(let w=0,k=O.length;w<k;w++){let F=N(O[w],Z[w],A);le(F.x,F.y,d+b)}for(let w=0,k=J.length;w<k;w++){let F=J[w];ae=re[w];for(let z=0,W=F.length;z<W;z++){let ie=N(F[z],ae[z],A);L?le(ie.x,ie.y+y[h-1].y,y[h-1].x+b):le(ie.x,ie.y,d+b)}}}function $(T,_){let b=T.length;for(;--b>=0;){let A=b,w=b-1;w<0&&(w=T.length-1);for(let k=0,F=h+2*f;k<F;k++){let z=B*k,W=B*(k+1);E(_+A+z,_+w+z,_+w+W,_+A+W)}}}function le(T,_,b){c.push(T),c.push(_),c.push(b)}function oe(T,_,b){C(T),C(_),C(b);let A=r.length/3,w=x.generateTopUV(n,r,A-3,A-2,A-1);V(w[0]),V(w[1]),V(w[2])}function E(T,_,b,A){C(T),C(_),C(A),C(_),C(b),C(A);let w=r.length/3,k=x.generateSideWallUV(n,r,w-6,w-3,w-2,w-1);V(k[0]),V(k[1]),V(k[3]),V(k[1]),V(k[2]),V(k[3])}function C(T){r.push(c[3*T+0]),r.push(c[3*T+1]),r.push(c[3*T+2])}function V(T){s.push(T.x),s.push(T.y)}(function(){let T=r.length/3;if(u){let _=0,b=B*_;for(let A=0;A<H;A++){let w=de[A];oe(w[2]+b,w[1]+b,w[0]+b)}_=h+2*f,b=B*_;for(let A=0;A<H;A++){let w=de[A];oe(w[0]+b,w[1]+b,w[2]+b)}}else{for(let _=0;_<H;_++){let b=de[_];oe(b[2],b[1],b[0])}for(let _=0;_<H;_++){let b=de[_];oe(b[0]+B*h,b[1]+B*h,b[2]+B*h)}}n.addGroup(T,r.length/3-T,0)})(),(function(){let T=r.length/3,_=0;$(O,_),_+=O.length;for(let b=0,A=J.length;b<A;b++){let w=J[b];$(w,_),_+=w.length}n.addGroup(T,r.length/3-T,1)})()}this.setAttribute("position",new Se(r,3)),this.setAttribute("uv",new Se(s,2)),this.computeVertexNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,n,r){if(r.shapes=[],Array.isArray(t))for(let s=0,o=t.length;s<o;s++){let l=t[s];r.shapes.push(l.uuid)}else r.shapes.push(t.uuid);return r.options=Object.assign({},n),n.extrudePath!==void 0&&(r.options.extrudePath=n.extrudePath.toJSON()),r})(this.parameters.shapes,this.parameters.options,e)}static fromJSON(e,t){let n=[];for(let s=0,o=e.shapes.length;s<o;s++){let l=t[e.shapes[s]];n.push(l)}let r=e.options.extrudePath;return r!==void 0&&(e.options.extrudePath=new na[r.type]().fromJSON(r)),new i(n,e.options)}},Xd={generateTopUV:function(i,e,t,n,r){let s=e[3*t],o=e[3*t+1],l=e[3*n],c=e[3*n+1],a=e[3*r],h=e[3*r+1];return[new ue(s,o),new ue(l,c),new ue(a,h)]},generateSideWallUV:function(i,e,t,n,r,s){let o=e[3*t],l=e[3*t+1],c=e[3*t+2],a=e[3*n],h=e[3*n+1],d=e[3*n+2],u=e[3*r],p=e[3*r+1],m=e[3*r+2],v=e[3*s],f=e[3*s+1],g=e[3*s+2];return Math.abs(l-h)<Math.abs(o-a)?[new ue(o,1-c),new ue(a,1-d),new ue(u,1-m),new ue(v,1-g)]:[new ue(l,1-c),new ue(h,1-d),new ue(p,1-m),new ue(f,1-g)]}},$i=class i extends Zn{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2;super([-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},sa=class i extends je{constructor(e=[new ue(0,-.5),new ue(.5,0),new ue(0,.5)],t=12,n=0,r=2*Math.PI){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:n,phiLength:r},t=Math.floor(t),r=Ge(r,0,2*Math.PI);let s=[],o=[],l=[],c=[],a=[],h=1/t,d=new U,u=new ue,p=new U,m=new U,v=new U,f=0,g=0;for(let x=0;x<=e.length-1;x++)switch(x){case 0:f=e[x+1].x-e[x].x,g=e[x+1].y-e[x].y,p.x=1*g,p.y=-f,p.z=0*g,v.copy(p),p.normalize(),c.push(p.x,p.y,p.z);break;case e.length-1:c.push(v.x,v.y,v.z);break;default:f=e[x+1].x-e[x].x,g=e[x+1].y-e[x].y,p.x=1*g,p.y=-f,p.z=0*g,m.copy(p),p.x+=v.x,p.y+=v.y,p.z+=v.z,p.normalize(),c.push(p.x,p.y,p.z),v.copy(m)}for(let x=0;x<=t;x++){let y=n+x*h*r,S=Math.sin(y),R=Math.cos(y);for(let M=0;M<=e.length-1;M++){d.x=e[M].x*S,d.y=e[M].y,d.z=e[M].x*R,o.push(d.x,d.y,d.z),u.x=x/t,u.y=M/(e.length-1),l.push(u.x,u.y);let I=c[3*M+0]*S,L=c[3*M+1],P=c[3*M+0]*R;a.push(I,L,P)}}for(let x=0;x<t;x++)for(let y=0;y<e.length-1;y++){let S=y+x*e.length,R=S,M=S+e.length,I=S+e.length+1,L=S+1;s.push(R,M,L),s.push(I,L,M)}this.setIndex(s),this.setAttribute("position",new Se(o,3)),this.setAttribute("uv",new Se(l,2)),this.setAttribute("normal",new Se(a,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.points,e.segments,e.phiStart,e.phiLength)}},aa=class i extends Zn{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},ht=class i extends je{constructor(e=1,t=1,n=1,r=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let s=e/2,o=t/2,l=Math.floor(n),c=Math.floor(r),a=l+1,h=c+1,d=e/l,u=t/c,p=[],m=[],v=[],f=[];for(let g=0;g<h;g++){let x=g*u-o;for(let y=0;y<a;y++){let S=y*d-s;m.push(S,-x,0),v.push(0,0,1),f.push(y/l),f.push(1-g/c)}}for(let g=0;g<c;g++)for(let x=0;x<l;x++){let y=x+a*g,S=x+a*(g+1),R=x+1+a*(g+1),M=x+1+a*g;p.push(y,S,M),p.push(S,R,M)}this.setIndex(p),this.setAttribute("position",new Se(m,3)),this.setAttribute("normal",new Se(v,3)),this.setAttribute("uv",new Se(f,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}},oa=class i extends je{constructor(e=.5,t=1,n=32,r=1,s=0,o=2*Math.PI){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:r,thetaStart:s,thetaLength:o},n=Math.max(3,n);let l=[],c=[],a=[],h=[],d=e,u=(t-e)/(r=Math.max(1,r)),p=new U,m=new ue;for(let v=0;v<=r;v++){for(let f=0;f<=n;f++){let g=s+f/n*o;p.x=d*Math.cos(g),p.y=d*Math.sin(g),c.push(p.x,p.y,p.z),a.push(0,0,1),m.x=(p.x/t+1)/2,m.y=(p.y/t+1)/2,h.push(m.x,m.y)}d+=u}for(let v=0;v<r;v++){let f=v*(n+1);for(let g=0;g<n;g++){let x=g+f,y=x,S=x+n+1,R=x+n+2,M=x+1;l.push(y,S,M),l.push(S,R,M)}}this.setIndex(l),this.setAttribute("position",new Se(c,3)),this.setAttribute("normal",new Se(a,3)),this.setAttribute("uv",new Se(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},la=class i extends je{constructor(e=new Gr([new ue(0,.5),new ue(-.5,-.5),new ue(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let n=[],r=[],s=[],o=[],l=0,c=0;if(Array.isArray(e)===!1)a(e);else for(let h=0;h<e.length;h++)a(e[h]),this.addGroup(l,c,h),l+=c,c=0;function a(h){let d=r.length/3,u=h.extractPoints(t),p=u.shape,m=u.holes;cn.isClockWise(p)===!1&&(p=p.reverse());for(let f=0,g=m.length;f<g;f++){let x=m[f];cn.isClockWise(x)===!0&&(m[f]=x.reverse())}let v=cn.triangulateShape(p,m);for(let f=0,g=m.length;f<g;f++){let x=m[f];p=p.concat(x)}for(let f=0,g=p.length;f<g;f++){let x=p[f];r.push(x.x,x.y,0),s.push(0,0,1),o.push(x.x,x.y)}for(let f=0,g=v.length;f<g;f++){let x=v[f],y=x[0]+d,S=x[1]+d,R=x[2]+d;n.push(y,S,R),c+=3}}this.setIndex(n),this.setAttribute("position",new Se(r,3)),this.setAttribute("normal",new Se(s,3)),this.setAttribute("uv",new Se(o,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,n){if(n.shapes=[],Array.isArray(t))for(let r=0,s=t.length;r<s;r++){let o=t[r];n.shapes.push(o.uuid)}else n.shapes.push(t.uuid);return n})(this.parameters.shapes,e)}static fromJSON(e,t){let n=[];for(let r=0,s=e.shapes.length;r<s;r++){let o=t[e.shapes[r]];n.push(o)}return new i(n,e.curveSegments)}},Qi=class i extends je{constructor(e=1,t=32,n=16,r=0,s=2*Math.PI,o=0,l=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:s,thetaStart:o,thetaLength:l},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let c=Math.min(o+l,Math.PI),a=0,h=[],d=new U,u=new U,p=[],m=[],v=[],f=[];for(let g=0;g<=n;g++){let x=[],y=g/n,S=0;g===0&&o===0?S=.5/t:g===n&&c===Math.PI&&(S=-.5/t);for(let R=0;R<=t;R++){let M=R/t;d.x=-e*Math.cos(r+M*s)*Math.sin(o+y*l),d.y=e*Math.cos(o+y*l),d.z=e*Math.sin(r+M*s)*Math.sin(o+y*l),m.push(d.x,d.y,d.z),u.copy(d).normalize(),v.push(u.x,u.y,u.z),f.push(M+S,1-y),x.push(a++)}h.push(x)}for(let g=0;g<n;g++)for(let x=0;x<t;x++){let y=h[g][x+1],S=h[g][x],R=h[g+1][x],M=h[g+1][x+1];(g!==0||o>0)&&p.push(y,S,M),(g!==n-1||c<Math.PI)&&p.push(S,R,M)}this.setIndex(p),this.setAttribute("position",new Se(m,3)),this.setAttribute("normal",new Se(v,3)),this.setAttribute("uv",new Se(f,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}},ca=class i extends Zn{constructor(e=1,t=0){super([1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],[2,1,0,0,3,2,1,3,0,2,3,1],e,t),this.type="TetrahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},ha=class i extends je{constructor(e=1,t=.4,n=12,r=48,s=2*Math.PI){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:r,arc:s},n=Math.floor(n),r=Math.floor(r);let o=[],l=[],c=[],a=[],h=new U,d=new U,u=new U;for(let p=0;p<=n;p++)for(let m=0;m<=r;m++){let v=m/r*s,f=p/n*Math.PI*2;d.x=(e+t*Math.cos(f))*Math.cos(v),d.y=(e+t*Math.cos(f))*Math.sin(v),d.z=t*Math.sin(f),l.push(d.x,d.y,d.z),h.x=e*Math.cos(v),h.y=e*Math.sin(v),u.subVectors(d,h).normalize(),c.push(u.x,u.y,u.z),a.push(m/r),a.push(p/n)}for(let p=1;p<=n;p++)for(let m=1;m<=r;m++){let v=(r+1)*p+m-1,f=(r+1)*(p-1)+m-1,g=(r+1)*(p-1)+m,x=(r+1)*p+m;o.push(v,f,x),o.push(f,g,x)}this.setIndex(o),this.setAttribute("position",new Se(l,3)),this.setAttribute("normal",new Se(c,3)),this.setAttribute("uv",new Se(a,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}},ua=class i extends je{constructor(e=1,t=.4,n=64,r=8,s=2,o=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:e,tube:t,tubularSegments:n,radialSegments:r,p:s,q:o},n=Math.floor(n),r=Math.floor(r);let l=[],c=[],a=[],h=[],d=new U,u=new U,p=new U,m=new U,v=new U,f=new U,g=new U;for(let y=0;y<=n;++y){let S=y/n*s*Math.PI*2;x(S,s,o,e,p),x(S+.01,s,o,e,m),f.subVectors(m,p),g.addVectors(m,p),v.crossVectors(f,g),g.crossVectors(v,f),v.normalize(),g.normalize();for(let R=0;R<=r;++R){let M=R/r*Math.PI*2,I=-t*Math.cos(M),L=t*Math.sin(M);d.x=p.x+(I*g.x+L*v.x),d.y=p.y+(I*g.y+L*v.y),d.z=p.z+(I*g.z+L*v.z),c.push(d.x,d.y,d.z),u.subVectors(d,p).normalize(),a.push(u.x,u.y,u.z),h.push(y/n),h.push(R/r)}}for(let y=1;y<=n;y++)for(let S=1;S<=r;S++){let R=(r+1)*(y-1)+(S-1),M=(r+1)*y+(S-1),I=(r+1)*y+S,L=(r+1)*(y-1)+S;l.push(R,M,L),l.push(M,I,L)}function x(y,S,R,M,I){let L=Math.cos(y),P=Math.sin(y),X=R/S*y,J=Math.cos(X);I.x=M*(2+J)*.5*L,I.y=M*(2+J)*P*.5,I.z=M*Math.sin(X)*.5}this.setIndex(l),this.setAttribute("position",new Se(c,3)),this.setAttribute("normal",new Se(a,3)),this.setAttribute("uv",new Se(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.tube,e.tubularSegments,e.radialSegments,e.p,e.q)}},da=class i extends je{constructor(e=new Br(new U(-1,-1,0),new U(-1,1,0),new U(1,1,0)),t=64,n=1,r=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:e,tubularSegments:t,radius:n,radialSegments:r,closed:s};let o=e.computeFrenetFrames(t,s);this.tangents=o.tangents,this.normals=o.normals,this.binormals=o.binormals;let l=new U,c=new U,a=new ue,h=new U,d=[],u=[],p=[],m=[];function v(f){h=e.getPointAt(f/t,h);let g=o.normals[f],x=o.binormals[f];for(let y=0;y<=r;y++){let S=y/r*Math.PI*2,R=Math.sin(S),M=-Math.cos(S);c.x=M*g.x+R*x.x,c.y=M*g.y+R*x.y,c.z=M*g.z+R*x.z,c.normalize(),u.push(c.x,c.y,c.z),l.x=h.x+n*c.x,l.y=h.y+n*c.y,l.z=h.z+n*c.z,d.push(l.x,l.y,l.z)}}(function(){for(let f=0;f<t;f++)v(f);v(s===!1?t:0),(function(){for(let f=0;f<=t;f++)for(let g=0;g<=r;g++)a.x=f/t,a.y=g/r,p.push(a.x,a.y)})(),(function(){for(let f=1;f<=t;f++)for(let g=1;g<=r;g++){let x=(r+1)*(f-1)+(g-1),y=(r+1)*f+(g-1),S=(r+1)*f+g,R=(r+1)*(f-1)+g;m.push(x,y,R),m.push(y,S,R)}})()})(),this.setIndex(m),this.setAttribute("position",new Se(d,3)),this.setAttribute("normal",new Se(u,3)),this.setAttribute("uv",new Se(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(e){return new i(new na[e.path.type]().fromJSON(e.path),e.tubularSegments,e.radius,e.radialSegments,e.closed)}},pa=class extends je{constructor(e=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:e},e!==null){let t=[],n=new Set,r=new U,s=new U;if(e.index!==null){let o=e.attributes.position,l=e.index,c=e.groups;c.length===0&&(c=[{start:0,count:l.count,materialIndex:0}]);for(let a=0,h=c.length;a<h;++a){let d=c[a],u=d.start;for(let p=u,m=u+d.count;p<m;p+=3)for(let v=0;v<3;v++){let f=l.getX(p+v),g=l.getX(p+(v+1)%3);r.fromBufferAttribute(o,f),s.fromBufferAttribute(o,g),Kc(r,s,n)===!0&&(t.push(r.x,r.y,r.z),t.push(s.x,s.y,s.z))}}}else{let o=e.attributes.position;for(let l=0,c=o.count/3;l<c;l++)for(let a=0;a<3;a++){let h=3*l+a,d=3*l+(a+1)%3;r.fromBufferAttribute(o,h),s.fromBufferAttribute(o,d),Kc(r,s,n)===!0&&(t.push(r.x,r.y,r.z),t.push(s.x,s.y,s.z))}}this.setAttribute("position",new Se(t,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};function Kc(i,e,t){let n=`${i.x},${i.y},${i.z}-${e.x},${e.y},${e.z}`,r=`${e.x},${e.y},${e.z}-${i.x},${i.y},${i.z}`;return t.has(n)!==!0&&t.has(r)!==!0&&(t.add(n),t.add(r),!0)}var Ym=Object.freeze({__proto__:null,BoxGeometry:Dn,CapsuleGeometry:Zs,CircleGeometry:Js,ConeGeometry:Ks,CylinderGeometry:ui,DodecahedronGeometry:Yi,EdgesGeometry:$s,ExtrudeGeometry:ra,IcosahedronGeometry:$i,LatheGeometry:sa,OctahedronGeometry:aa,PlaneGeometry:ht,PolyhedronGeometry:Zn,RingGeometry:oa,ShapeGeometry:la,SphereGeometry:Qi,TetrahedronGeometry:ca,TorusGeometry:ha,TorusKnotGeometry:ua,TubeGeometry:da,WireframeGeometry:pa});var pi=class extends pn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ce(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ce(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new ue(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Et,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Xt=class extends pn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Ce(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ce(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new ue(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Et,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},fa=class extends pn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},ma=class extends pn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Fs(i,e){return i&&i.constructor!==e?typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i):i}function qd(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}var fi=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r!==void 0?r:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],s=t[n-1];n:{e:{let o;t:{i:if(!(e<r)){for(let l=n+2;;){if(r===void 0){if(e<s)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===l)break;if(s=r,r=t[++n],e<r)break e}o=t.length;break t}if(!(e>=s)){let l=t[1];e<l&&(n=2,s=l);for(let c=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===c)break;if(r=s,s=t[--n-1],e>=s)break e}o=n,n=0;break t}break n}for(;n<o;){let l=n+o>>>1;e<t[l]?o=l:n=l+1}if(r=t[n],s=t[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,r)}return this.interpolate_(n,s,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,s=e*r;for(let o=0;o!==r;++o)t[o]=n[s+o];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},ga=class extends fi{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Go,endingEnd:Go}}intervalChanged_(e,t,n){let r=this.parameterPositions,s=e-2,o=e+1,l=r[s],c=r[o];if(l===void 0)switch(this.getSettings_().endingStart){case Vo:s=e,l=2*t-n;break;case Ho:s=r.length-2,l=t+r[s]-r[s+1];break;default:s=e,l=n}if(c===void 0)switch(this.getSettings_().endingEnd){case Vo:o=e,c=2*n-t;break;case Ho:o=1,c=n+r[1]-r[0];break;default:o=e-1,c=t}let a=.5*(n-t),h=this.valueSize;this._weightPrev=a/(t-l),this._weightNext=a/(c-n),this._offsetPrev=s*h,this._offsetNext=o*h}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,l=this.valueSize,c=e*l,a=c-l,h=this._offsetPrev,d=this._offsetNext,u=this._weightPrev,p=this._weightNext,m=(n-t)/(r-t),v=m*m,f=v*m,g=-u*f+2*u*v-u*m,x=(1+u)*f+(-1.5-2*u)*v+(-.5+u)*m+1,y=(-1-p)*f+(1.5+p)*v+.5*m,S=p*f-p*v;for(let R=0;R!==l;++R)s[R]=g*o[h+R]+x*o[a+R]+y*o[c+R]+S*o[d+R];return s}},va=class extends fi{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,l=this.valueSize,c=e*l,a=c-l,h=(n-t)/(r-t),d=1-h;for(let u=0;u!==l;++u)s[u]=o[a+u]*d+o[c+u]*h;return s}},_a=class extends fi{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},Bt=class{constructor(e,t,n,r){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Fs(t,this.TimeBufferType),this.values=Fs(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Fs(e.times,Array),values:Fs(e.values,Array)};let r=e.getInterpolation();r!==e.DefaultInterpolation&&(n.interpolation=r)}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new _a(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new va(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new ga(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case Sr:t=this.InterpolantFactoryMethodDiscrete;break;case Gs:t=this.InterpolantFactoryMethodLinear;break;case Os:t=this.InterpolantFactoryMethodSmooth}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0){if(e===this.DefaultInterpolation)throw new Error(n);this.setInterpolation(this.DefaultInterpolation)}return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Sr;case this.InterpolantFactoryMethodLinear:return Gs;case this.InterpolantFactoryMethodSmooth:return Os}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e}return this}trim(e,t){let n=this.times,r=n.length,s=0,o=r-1;for(;s!==r&&n[s]<e;)++s;for(;o!==-1&&n[o]>t;)--o;if(++o,s!==0||o!==r){s>=o&&(o=Math.max(o,1),s=o-1);let l=this.getValueSize();this.times=n.slice(s,o),this.values=this.values.slice(s*l,o*l)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,r=this.values,s=n.length;s===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let l=0;l!==s;l++){let c=n[l];if(typeof c=="number"&&isNaN(c)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,l,c),e=!1;break}if(o!==null&&o>c){console.error("THREE.KeyframeTrack: Out of order keys.",this,l,c,o),e=!1;break}o=c}if(r!==void 0&&qd(r))for(let l=0,c=r.length;l!==c;++l){let a=r[l];if(isNaN(a)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,l,a),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===Os,s=e.length-1,o=1;for(let l=1;l<s;++l){let c=!1,a=e[l];if(a!==e[l+1]&&(l!==1||a!==e[0]))if(r)c=!0;else{let h=l*n,d=h-n,u=h+n;for(let p=0;p!==n;++p){let m=t[h+p];if(m!==t[d+p]||m!==t[u+p]){c=!0;break}}}if(c){if(l!==o){e[o]=e[l];let h=l*n,d=o*n;for(let u=0;u!==n;++u)t[d+u]=t[h+u]}++o}}if(s>0){e[o]=e[s];for(let l=s*n,c=o*n,a=0;a!==n;++a)t[c+a]=t[l+a];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=new this.constructor(this.name,e,t);return n.createInterpolant=this.createInterpolant,n}};Bt.prototype.ValueTypeName="",Bt.prototype.TimeBufferType=Float32Array,Bt.prototype.ValueBufferType=Float32Array,Bt.prototype.DefaultInterpolation=Gs;var Wn=class extends Bt{constructor(e,t,n){super(e,t,n)}};Wn.prototype.ValueTypeName="bool",Wn.prototype.ValueBufferType=Array,Wn.prototype.DefaultInterpolation=Sr,Wn.prototype.InterpolantFactoryMethodLinear=void 0,Wn.prototype.InterpolantFactoryMethodSmooth=void 0;var xa=class extends Bt{constructor(e,t,n,r){super(e,t,n,r)}};xa.prototype.ValueTypeName="color";var ya=class extends Bt{constructor(e,t,n,r){super(e,t,n,r)}};ya.prototype.ValueTypeName="number";var Ma=class extends fi{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,l=this.valueSize,c=(n-t)/(r-t),a=e*l;for(let h=a+l;a!==h;a+=4)wt.slerpFlat(s,0,o,a-l,o,a,c);return s}},jr=class extends Bt{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new Ma(this.times,this.values,this.getValueSize(),e)}};jr.prototype.ValueTypeName="quaternion",jr.prototype.InterpolantFactoryMethodSmooth=void 0;var jn=class extends Bt{constructor(e,t,n){super(e,t,n)}};jn.prototype.ValueTypeName="string",jn.prototype.ValueBufferType=Array,jn.prototype.DefaultInterpolation=Sr,jn.prototype.InterpolantFactoryMethodLinear=void 0,jn.prototype.InterpolantFactoryMethodSmooth=void 0;var ba=class extends Bt{constructor(e,t,n,r){super(e,t,n,r)}};ba.prototype.ValueTypeName="vector";var Sa=class{constructor(e,t,n){let r=this,s,o=!1,l=0,c=0,a=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this.abortController=new AbortController,this.itemStart=function(h){c++,o===!1&&r.onStart!==void 0&&r.onStart(h,l,c),o=!0},this.itemEnd=function(h){l++,r.onProgress!==void 0&&r.onProgress(h,l,c),l===c&&(o=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(h){r.onError!==void 0&&r.onError(h)},this.resolveURL=function(h){return s?s(h):h},this.setURLModifier=function(h){return s=h,this},this.addHandler=function(h,d){return a.push(h,d),this},this.removeHandler=function(h){let d=a.indexOf(h);return d!==-1&&a.splice(d,2),this},this.getHandler=function(h){for(let d=0,u=a.length;d<u;d+=2){let p=a[d],m=a[d+1];if(p.global&&(p.lastIndex=0),p.test(h))return m}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},nu=new Sa,Ta=class{constructor(e){this.manager=e!==void 0?e:nu,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let n=this;return new Promise(function(r,s){n.load(e,r,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};Ta.DEFAULT_MATERIAL_NAME="__DEFAULT";var Xr=class extends _t{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Ce(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},mi=class extends Xr{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(_t.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ce(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},zo=new Ne,$c=new U,Qc=new U,Jo=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ue(512,512),this.mapType=vn,this.map=null,this.mapPass=null,this.matrix=new Ne,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new qn,this._frameExtents=new ue(1,1),this._viewportCount=1,this._viewports=[new Ke(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,n=this.matrix;$c.setFromMatrixPosition(e.matrixWorld),t.position.copy($c),Qc.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Qc),t.updateMatrixWorld(),zo.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(zo,t.coordinateSystem,t.reversedDepth),t.reversedDepth?n.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(zo)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),this.mapSize.x===512&&this.mapSize.y===512||(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var Zm=new Ne,Jm=new U,Km=new U;var qr=class extends Xi{constructor(e=-1,t=1,n=1,r=-1,s=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=s,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,s,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,s=n-e,o=n+e,l=r+t,c=r-t;if(this.view!==null&&this.view.enabled){let a=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=a*this.view.offsetX,o=s+a*this.view.width,l-=h*this.view.offsetY,c=l-h*this.view.height}this.projectionMatrix.makeOrthographic(s,o,l,c,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Ko=class extends Jo{constructor(){super(new qr(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},mn=class extends Xr{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(_t.DEFAULT_UP),this.updateMatrix(),this.target=new _t,this.shadow=new Ko}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var $m=new Ne,Qm=new Ne,e0=new Ne;var wa=class extends Tt{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var t0=new U,n0=new wt,i0=new U,r0=new U,s0=new U;var a0=new U,o0=new wt,l0=new U,c0=new U;var Wl="\\[\\]\\.:\\/",Yd=new RegExp("["+Wl+"]","g"),ko="[^"+Wl+"]",Zd="[^"+Wl.replace("\\.","")+"]",Jd=new RegExp("^"+/((?:WC+[\/:])*)/.source.replace("WC",ko)+/(WCOD+)?/.source.replace("WCOD",Zd)+/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",ko)+/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",ko)+"$"),Kd=["material","materials","bones","map"],Je=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Yd,"")}static parseTrackName(e){let t=Jd.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(".");if(r!==void 0&&r!==-1){let s=n.nodeName.substring(r+1);Kd.indexOf(s)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=s)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(s){for(let o=0;o<s.length;o++){let l=s[o];if(l.name===t||l.uuid===t)return l;let c=n(l.children);if(c)return c}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,r=t.propertyName,s=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e)return void console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");if(n){let a=t.objectIndex;switch(n){case"materials":if(!e.material)return void console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.materials)return void console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);e=e.material.materials;break;case"bones":if(!e.skeleton)return void console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===a){a=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material)return void console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.map)return void console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);e=e.material.map;break;default:if(e[n]===void 0)return void console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);e=e[n]}if(a!==void 0){if(e[a]===void 0)return void console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);e=e[a]}}let o=e[r];if(o===void 0){let a=t.nodeName;return void console.error("THREE.PropertyBinding: Trying to update property for track: "+a+"."+r+" but it wasn't found.",e)}let l=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?l=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(l=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(s!==void 0){if(r==="morphTargetInfluences"){if(!e.geometry)return void console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);if(!e.geometry.morphAttributes)return void console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=s}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=r;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][l]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Je.Composite=class{constructor(i,e,t){let n=t||Je.parseTrackName(e);this._targetGroup=i,this._bindings=i.subscribe_(e,n)}getValue(i,e){this.bind();let t=this._targetGroup.nCachedObjects_,n=this._bindings[t];n!==void 0&&n.getValue(i,e)}setValue(i,e){let t=this._bindings;for(let n=this._targetGroup.nCachedObjects_,r=t.length;n!==r;++n)t[n].setValue(i,e)}bind(){let i=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=i.length;e!==t;++e)i[e].bind()}unbind(){let i=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=i.length;e!==t;++e)i[e].unbind()}},Je.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},Je.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},Je.prototype.GetterByBindingType=[Je.prototype._getValue_direct,Je.prototype._getValue_array,Je.prototype._getValue_arrayElement,Je.prototype._getValue_toArray],Je.prototype.SetterByBindingTypeAndVersioning=[[Je.prototype._setValue_direct,Je.prototype._setValue_direct_setNeedsUpdate,Je.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Je.prototype._setValue_array,Je.prototype._setValue_array_setNeedsUpdate,Je.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Je.prototype._setValue_arrayElement,Je.prototype._setValue_arrayElement_setNeedsUpdate,Je.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Je.prototype._setValue_fromArray,Je.prototype._setValue_fromArray_setNeedsUpdate,Je.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var h0=new Float32Array(1);var eh=new Ne,Yr=class{constructor(e,t,n=0,r=1/0){this.ray=new Xn(e,t),this.near=n,this.far=r,this.camera=null,this.layers=new ji,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return eh.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(eh),this}intersectObject(e,t=!0,n=[]){return $o(e,this,n,t),n.sort(th),n}intersectObjects(e,t=!0,n=[]){for(let r=0,s=e.length;r<s;r++)$o(e[r],this,n,t);return n.sort(th),n}};function th(i,e){return i.distance-e.distance}function $o(i,e,t,n){let r=!0;if(i.layers.test(e.layers)&&i.raycast(e,t)===!1&&(r=!1),r===!0&&n===!0){let s=i.children;for(let o=0,l=s.length;o<l;o++)$o(s[o],e,t,!0)}}var u0=new ue;var d0=new U,p0=new U,f0=new U,m0=new U,g0=new U,v0=new U,_0=new U;var x0=new U;var y0=new U,M0=new Ne,b0=new Ne;var S0=new U,T0=new Ce,w0=new Ce;var E0=new U,A0=new U,C0=new U;var R0=new U,P0=new Xi;var I0=new en;var L0=new U;function jl(i,e,t,n){let r=(function(s){switch(s){case vn:case rl:return{byteLength:1,components:1};case nr:case sl:case ir:return{byteLength:2,components:1};case Oa:case Ba:return{byteLength:2,components:4};case yi:case Fa:case _n:return{byteLength:4,components:1};case al:case ol:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${s}.`)})(n);switch(t){case 1021:return i*e;case ll:case za:return i*e/r.components*r.byteLength;case 1030:case 1031:return i*e*2/r.components*r.byteLength;case 1022:return i*e*3/r.components*r.byteLength;case tn:case 1033:return i*e*4/r.components*r.byteLength;case 33776:case 33777:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case 33778:case 33779:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case 35841:case 35843:return Math.max(i,16)*Math.max(e,8)/4;case 35840:case 35842:return Math.max(i,8)*Math.max(e,8)/2;case 36196:case 37492:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case 37496:case 37808:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case 37809:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case 37810:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case 37811:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case 37812:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case 37813:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case 37814:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case 37815:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case 37816:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case 37817:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case 37818:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case 37819:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case 37820:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case 37821:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(i/4)*Math.ceil(e/4)*16;case 36283:case 36284:return Math.ceil(i/4)*Math.ceil(e/4)*8;case 36285:case 36286:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}})),typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function Eu(){let i=null,e=!1,t=null,n=null;function r(s,o){t(s,o),n=i.requestAnimationFrame(r)}return{start:function(){e!==!0&&t!==null&&(n=i.requestAnimationFrame(r),e=!0)},stop:function(){i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){i=s}}}function Qd(i){let e=new WeakMap;return{get:function(t){return t.isInterleavedBufferAttribute&&(t=t.data),e.get(t)},remove:function(t){t.isInterleavedBufferAttribute&&(t=t.data);let n=e.get(t);n&&(i.deleteBuffer(n.buffer),e.delete(t))},update:function(t,n){if(t.isInterleavedBufferAttribute&&(t=t.data),t.isGLBufferAttribute){let s=e.get(t);return void((!s||s.version<t.version)&&e.set(t,{buffer:t.buffer,type:t.type,bytesPerElement:t.elementSize,version:t.version}))}let r=e.get(t);if(r===void 0)e.set(t,(function(s,o){let l=s.array,c=s.usage,a=l.byteLength,h=i.createBuffer(),d;if(i.bindBuffer(o,h),i.bufferData(o,l,c),s.onUploadCallback(),l instanceof Float32Array)d=i.FLOAT;else if(typeof Float16Array<"u"&&l instanceof Float16Array)d=i.HALF_FLOAT;else if(l instanceof Uint16Array)d=s.isFloat16BufferAttribute?i.HALF_FLOAT:i.UNSIGNED_SHORT;else if(l instanceof Int16Array)d=i.SHORT;else if(l instanceof Uint32Array)d=i.UNSIGNED_INT;else if(l instanceof Int32Array)d=i.INT;else if(l instanceof Int8Array)d=i.BYTE;else if(l instanceof Uint8Array)d=i.UNSIGNED_BYTE;else{if(!(l instanceof Uint8ClampedArray))throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);d=i.UNSIGNED_BYTE}return{buffer:h,type:d,bytesPerElement:l.BYTES_PER_ELEMENT,version:s.version,size:a}})(t,n));else if(r.version<t.version){if(r.size!==t.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");(function(s,o,l){let c=o.array,a=o.updateRanges;if(i.bindBuffer(l,s),a.length===0)i.bufferSubData(l,0,c);else{a.sort((d,u)=>d.start-u.start);let h=0;for(let d=1;d<a.length;d++){let u=a[h],p=a[d];p.start<=u.start+u.count+1?u.count=Math.max(u.count,p.start+p.count-u.start):(++h,a[h]=p)}a.length=h+1;for(let d=0,u=a.length;d<u;d++){let p=a[d];i.bufferSubData(l,p.start*c.BYTES_PER_ELEMENT,c,p.start,p.count)}o.clearUpdateRanges()}o.onUploadCallback()})(r.buffer,t,n),r.version=t.version}}}}var Oe={alphahash_fragment:`#ifdef USE_ALPHAHASH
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
}`},ve={common:{diffuse:{value:new Ce(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Fe},alphaMap:{value:null},alphaMapTransform:{value:new Fe},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Fe}},envmap:{envMap:{value:null},envMapRotation:{value:new Fe},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Fe}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Fe}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Fe},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Fe},normalScale:{value:new ue(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Fe},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Fe}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Fe}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Fe}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ce(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Ce(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Fe},alphaTest:{value:0},uvTransform:{value:new Fe}},sprite:{diffuse:{value:new Ce(16777215)},opacity:{value:1},center:{value:new ue(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Fe},alphaMap:{value:null},alphaMapTransform:{value:new Fe},alphaTest:{value:0}}},xn={basic:{uniforms:At([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.fog]),vertexShader:Oe.meshbasic_vert,fragmentShader:Oe.meshbasic_frag},lambert:{uniforms:At([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)}}]),vertexShader:Oe.meshlambert_vert,fragmentShader:Oe.meshlambert_frag},phong:{uniforms:At([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)},specular:{value:new Ce(1118481)},shininess:{value:30}}]),vertexShader:Oe.meshphong_vert,fragmentShader:Oe.meshphong_frag},standard:{uniforms:At([ve.common,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.roughnessmap,ve.metalnessmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Oe.meshphysical_vert,fragmentShader:Oe.meshphysical_frag},toon:{uniforms:At([ve.common,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.gradientmap,ve.fog,ve.lights,{emissive:{value:new Ce(0)}}]),vertexShader:Oe.meshtoon_vert,fragmentShader:Oe.meshtoon_frag},matcap:{uniforms:At([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,{matcap:{value:null}}]),vertexShader:Oe.meshmatcap_vert,fragmentShader:Oe.meshmatcap_frag},points:{uniforms:At([ve.points,ve.fog]),vertexShader:Oe.points_vert,fragmentShader:Oe.points_frag},dashed:{uniforms:At([ve.common,ve.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Oe.linedashed_vert,fragmentShader:Oe.linedashed_frag},depth:{uniforms:At([ve.common,ve.displacementmap]),vertexShader:Oe.depth_vert,fragmentShader:Oe.depth_frag},normal:{uniforms:At([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,{opacity:{value:1}}]),vertexShader:Oe.meshnormal_vert,fragmentShader:Oe.meshnormal_frag},sprite:{uniforms:At([ve.sprite,ve.fog]),vertexShader:Oe.sprite_vert,fragmentShader:Oe.sprite_frag},background:{uniforms:{uvTransform:{value:new Fe},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Oe.background_vert,fragmentShader:Oe.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Fe}},vertexShader:Oe.backgroundCube_vert,fragmentShader:Oe.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Oe.cube_vert,fragmentShader:Oe.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Oe.equirect_vert,fragmentShader:Oe.equirect_frag},distanceRGBA:{uniforms:At([ve.common,ve.displacementmap,{referencePosition:{value:new U},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Oe.distanceRGBA_vert,fragmentShader:Oe.distanceRGBA_frag},shadow:{uniforms:At([ve.lights,ve.fog,{color:{value:new Ce(0)},opacity:{value:1}}]),vertexShader:Oe.shadow_vert,fragmentShader:Oe.shadow_frag}};xn.physical={uniforms:At([xn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Fe},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Fe},clearcoatNormalScale:{value:new ue(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Fe},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Fe},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Fe},sheen:{value:0},sheenColor:{value:new Ce(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Fe},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Fe},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Fe},transmissionSamplerSize:{value:new ue},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Fe},attenuationDistance:{value:0},attenuationColor:{value:new Ce(0)},specularColor:{value:new Ce(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Fe},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Fe},anisotropyVector:{value:new ue},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Fe}}]),vertexShader:Oe.meshphysical_vert,fragmentShader:Oe.meshphysical_frag};var Wa={r:0,b:0,g:0},Si=new Et,ep=new Ne;function tp(i,e,t,n,r,s,o){let l=new Ce(0),c,a,h=s===!0?0:1,d=null,u=0,p=null;function m(f){let g=f.isScene===!0?f.background:null;return g&&g.isTexture&&(g=(f.backgroundBlurriness>0?t:e).get(g)),g}function v(f,g){f.getRGB(Wa,Vl(i)),n.buffers.color.setClear(Wa.r,Wa.g,Wa.b,g,o)}return{getClearColor:function(){return l},setClearColor:function(f,g=1){l.set(f),h=g,v(l,h)},getClearAlpha:function(){return h},setClearAlpha:function(f){h=f,v(l,h)},render:function(f){let g=!1,x=m(f);x===null?v(l,h):x&&x.isColor&&(v(x,1),g=!0);let y=i.xr.getEnvironmentBlendMode();y==="additive"?n.buffers.color.setClear(0,0,0,1,o):y==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,o),(i.autoClear||g)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))},addToRenderList:function(f,g){let x=m(g);x&&(x.isCubeTexture||x.mapping===Jr)?(a===void 0&&(a=new qe(new Dn(1,1,1),new gt({name:"BackgroundCubeMaterial",uniforms:bi(xn.backgroundCube.uniforms),vertexShader:xn.backgroundCube.vertexShader,fragmentShader:xn.backgroundCube.fragmentShader,side:Pt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),a.geometry.deleteAttribute("normal"),a.geometry.deleteAttribute("uv"),a.onBeforeRender=function(y,S,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(a.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(a)),Si.copy(g.backgroundRotation),Si.x*=-1,Si.y*=-1,Si.z*=-1,x.isCubeTexture&&x.isRenderTargetTexture===!1&&(Si.y*=-1,Si.z*=-1),a.material.uniforms.envMap.value=x,a.material.uniforms.flipEnvMap.value=x.isCubeTexture&&x.isRenderTargetTexture===!1?-1:1,a.material.uniforms.backgroundBlurriness.value=g.backgroundBlurriness,a.material.uniforms.backgroundIntensity.value=g.backgroundIntensity,a.material.uniforms.backgroundRotation.value.setFromMatrix4(ep.makeRotationFromEuler(Si)),a.material.toneMapped=Xe.getTransfer(x.colorSpace)!==Ye,d===x&&u===x.version&&p===i.toneMapping||(a.material.needsUpdate=!0,d=x,u=x.version,p=i.toneMapping),a.layers.enableAll(),f.unshift(a,a.geometry,a.material,0,0,null)):x&&x.isTexture&&(c===void 0&&(c=new qe(new ht(2,2),new gt({name:"BackgroundMaterial",uniforms:bi(xn.background.uniforms),vertexShader:xn.background.vertexShader,fragmentShader:xn.background.fragmentShader,side:gi,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=x,c.material.uniforms.backgroundIntensity.value=g.backgroundIntensity,c.material.toneMapped=Xe.getTransfer(x.colorSpace)!==Ye,x.matrixAutoUpdate===!0&&x.updateMatrix(),c.material.uniforms.uvTransform.value.copy(x.matrix),d===x&&u===x.version&&p===i.toneMapping||(c.material.needsUpdate=!0,d=x,u=x.version,p=i.toneMapping),c.layers.enableAll(),f.unshift(c,c.geometry,c.material,0,0,null))},dispose:function(){a!==void 0&&(a.geometry.dispose(),a.material.dispose(),a=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}}}function np(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},r=a(null),s=r,o=!1;function l(g){return i.bindVertexArray(g)}function c(g){return i.deleteVertexArray(g)}function a(g){let x=[],y=[],S=[];for(let R=0;R<t;R++)x[R]=0,y[R]=0,S[R]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:x,enabledAttributes:y,attributeDivisors:S,object:g,attributes:{},index:null}}function h(){let g=s.newAttributes;for(let x=0,y=g.length;x<y;x++)g[x]=0}function d(g){u(g,0)}function u(g,x){let y=s.newAttributes,S=s.enabledAttributes,R=s.attributeDivisors;y[g]=1,S[g]===0&&(i.enableVertexAttribArray(g),S[g]=1),R[g]!==x&&(i.vertexAttribDivisor(g,x),R[g]=x)}function p(){let g=s.newAttributes,x=s.enabledAttributes;for(let y=0,S=x.length;y<S;y++)x[y]!==g[y]&&(i.disableVertexAttribArray(y),x[y]=0)}function m(g,x,y,S,R,M,I){I===!0?i.vertexAttribIPointer(g,x,y,R,M):i.vertexAttribPointer(g,x,y,S,R,M)}function v(){f(),o=!0,s!==r&&(s=r,l(s.object))}function f(){r.geometry=null,r.program=null,r.wireframe=!1}return{setup:function(g,x,y,S,R){let M=!1,I=(function(L,P,X){let J=X.wireframe===!0,G=n[L.id];G===void 0&&(G={},n[L.id]=G);let te=G[P.id];te===void 0&&(te={},G[P.id]=te);let O=te[J];return O===void 0&&(O=a(i.createVertexArray()),te[J]=O),O})(S,y,x);s!==I&&(s=I,l(s.object)),M=(function(L,P,X,J){let G=s.attributes,te=P.attributes,O=0,N=X.getAttributes();for(let B in N)if(N[B].location>=0){let q=G[B],Z=te[B];if(Z===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(Z=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(Z=L.instanceColor)),q===void 0||q.attribute!==Z||Z&&q.data!==Z.data)return!0;O++}return s.attributesNum!==O||s.index!==J})(g,S,y,R),M&&(function(L,P,X,J){let G={},te=P.attributes,O=0,N=X.getAttributes();for(let B in N)if(N[B].location>=0){let q=te[B];q===void 0&&(B==="instanceMatrix"&&L.instanceMatrix&&(q=L.instanceMatrix),B==="instanceColor"&&L.instanceColor&&(q=L.instanceColor));let Z={};Z.attribute=q,q&&q.data&&(Z.data=q.data),G[B]=Z,O++}s.attributes=G,s.attributesNum=O,s.index=J})(g,S,y,R),R!==null&&e.update(R,i.ELEMENT_ARRAY_BUFFER),(M||o)&&(o=!1,(function(L,P,X,J){h();let G=J.attributes,te=X.getAttributes(),O=P.defaultAttributeValues;for(let N in te){let B=te[N];if(B.location>=0){let q=G[N];if(q===void 0&&(N==="instanceMatrix"&&L.instanceMatrix&&(q=L.instanceMatrix),N==="instanceColor"&&L.instanceColor&&(q=L.instanceColor)),q!==void 0){let Z=q.normalized,re=q.itemSize,ae=e.get(q);if(ae===void 0)continue;let de=ae.buffer,Y=ae.type,H=ae.bytesPerElement,K=Y===i.INT||Y===i.UNSIGNED_INT||q.gpuType===Fa;if(q.isInterleavedBufferAttribute){let $=q.data,le=$.stride,oe=q.offset;if($.isInstancedInterleavedBuffer){for(let E=0;E<B.locationSize;E++)u(B.location+E,$.meshPerAttribute);L.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=$.meshPerAttribute*$.count)}else for(let E=0;E<B.locationSize;E++)d(B.location+E);i.bindBuffer(i.ARRAY_BUFFER,de);for(let E=0;E<B.locationSize;E++)m(B.location+E,re/B.locationSize,Y,Z,le*H,(oe+re/B.locationSize*E)*H,K)}else{if(q.isInstancedBufferAttribute){for(let $=0;$<B.locationSize;$++)u(B.location+$,q.meshPerAttribute);L.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=q.meshPerAttribute*q.count)}else for(let $=0;$<B.locationSize;$++)d(B.location+$);i.bindBuffer(i.ARRAY_BUFFER,de);for(let $=0;$<B.locationSize;$++)m(B.location+$,re/B.locationSize,Y,Z,re*H,re/B.locationSize*$*H,K)}}else if(O!==void 0){let Z=O[N];if(Z!==void 0)switch(Z.length){case 2:i.vertexAttrib2fv(B.location,Z);break;case 3:i.vertexAttrib3fv(B.location,Z);break;case 4:i.vertexAttrib4fv(B.location,Z);break;default:i.vertexAttrib1fv(B.location,Z)}}}}p()})(g,x,y,S),R!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(R).buffer))},reset:v,resetDefaultState:f,dispose:function(){v();for(let g in n){let x=n[g];for(let y in x){let S=x[y];for(let R in S)c(S[R].object),delete S[R];delete x[y]}delete n[g]}},releaseStatesOfGeometry:function(g){if(n[g.id]===void 0)return;let x=n[g.id];for(let y in x){let S=x[y];for(let R in S)c(S[R].object),delete S[R];delete x[y]}delete n[g.id]},releaseStatesOfProgram:function(g){for(let x in n){let y=n[x];if(y[g.id]===void 0)continue;let S=y[g.id];for(let R in S)c(S[R].object),delete S[R];delete y[g.id]}},initAttributes:h,enableAttribute:d,disableUnusedAttributes:p}}function ip(i,e,t){let n;function r(s,o,l){l!==0&&(i.drawArraysInstanced(n,s,o,l),t.update(o,n,l))}this.setMode=function(s){n=s},this.render=function(s,o){i.drawArrays(n,s,o),t.update(o,n,1)},this.renderInstances=r,this.renderMultiDraw=function(s,o,l){if(l===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,s,0,o,0,l);let c=0;for(let a=0;a<l;a++)c+=o[a];t.update(c,n,1)},this.renderMultiDrawInstances=function(s,o,l,c){if(l===0)return;let a=e.get("WEBGL_multi_draw");if(a===null)for(let h=0;h<s.length;h++)r(s[h],o[h],c[h]);else{a.multiDrawArraysInstancedWEBGL(n,s,0,o,0,c,0,l);let h=0;for(let d=0;d<l;d++)h+=o[d]*c[d];t.update(h,n,1)}}}function rp(i,e,t,n){let r;function s(u){if(u==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";u="mediump"}return u==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let o=t.precision!==void 0?t.precision:"highp",l=s(o);l!==o&&(console.warn("THREE.WebGLRenderer:",o,"not supported, using",l,"instead."),o=l);let c=t.logarithmicDepthBuffer===!0,a=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),h=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),d=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS);return{isWebGL2:!0,getMaxAnisotropy:function(){if(r!==void 0)return r;if(e.has("EXT_texture_filter_anisotropic")===!0){let u=e.get("EXT_texture_filter_anisotropic");r=i.getParameter(u.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else r=0;return r},getMaxPrecision:s,textureFormatReadable:function(u){return u===tn||n.convert(u)===i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(u){let p=u===ir&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(u!==vn&&n.convert(u)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE)&&u!==_n&&!p)},precision:o,logarithmicDepthBuffer:c,reversedDepthBuffer:a,maxTextures:h,maxVertexTextures:d,maxTextureSize:i.getParameter(i.MAX_TEXTURE_SIZE),maxCubemapSize:i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),maxAttributes:i.getParameter(i.MAX_VERTEX_ATTRIBS),maxVertexUniforms:i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),maxVaryings:i.getParameter(i.MAX_VARYING_VECTORS),maxFragmentUniforms:i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),vertexTextures:d>0,maxSamples:i.getParameter(i.MAX_SAMPLES)}}function sp(i){let e=this,t=null,n=0,r=!1,s=!1,o=new ln,l=new Fe,c={value:null,needsUpdate:!1};function a(h,d,u,p){let m=h!==null?h.length:0,v=null;if(m!==0){if(v=c.value,p!==!0||v===null){let f=u+4*m,g=d.matrixWorldInverse;l.getNormalMatrix(g),(v===null||v.length<f)&&(v=new Float32Array(f));for(let x=0,y=u;x!==m;++x,y+=4)o.copy(h[x]).applyMatrix4(g,l),o.normal.toArray(v,y),v[y+3]=o.constant}c.value=v,c.needsUpdate=!0}return e.numPlanes=m,e.numIntersection=0,v}this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(h,d){let u=h.length!==0||d||n!==0||r;return r=d,n=h.length,u},this.beginShadows=function(){s=!0,a(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(h,d){t=a(h,d,0)},this.setState=function(h,d,u){let p=h.clippingPlanes,m=h.clipIntersection,v=h.clipShadows,f=i.get(h);if(!r||p===null||p.length===0||s&&!v)s?a(null):(function(){c.value!==t&&(c.value=t,c.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0})();else{let g=s?0:n,x=4*g,y=f.clippingState||null;c.value=y,y=a(p,d,x,u);for(let S=0;S!==x;++S)y[S]=t[S];f.clippingState=y,this.numIntersection=m?this.numPlanes:0,this.numPlanes+=g}}}function ap(i){let e=new WeakMap;function t(r,s){return s===Da?r.mapping=tr:s===Ua&&(r.mapping=_i),r}function n(r){let s=r.target;s.removeEventListener("dispose",n);let o=e.get(s);o!==void 0&&(e.delete(s),o.dispose())}return{get:function(r){if(r&&r.isTexture){let s=r.mapping;if(s===Da||s===Ua){if(e.has(r))return t(e.get(r).texture,r.mapping);{let o=r.image;if(o&&o.height>0){let l=new qs(o.height);return l.fromEquirectangularTexture(i,r),e.set(r,l),r.addEventListener("dispose",n),t(l.texture,r.mapping)}return null}}}return r},dispose:function(){e=new WeakMap}}}var iu=[.125,.215,.35,.446,.526,.582],es=20,Xl=new qr,ru=new Ce,ql=null,Yl=0,Zl=0,Jl=!1,wi=(1+Math.sqrt(5))/2,ar=1/wi,su=[new U(-wi,ar,0),new U(wi,ar,0),new U(-ar,0,wi),new U(ar,0,wi),new U(0,wi,-ar),new U(0,wi,ar),new U(-1,1,-1),new U(1,1,-1),new U(-1,1,1),new U(1,1,1)],op=new U,qa=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,n=.1,r=100,s={}){let{size:o=256,position:l=op}=s;ql=this._renderer.getRenderTarget(),Yl=this._renderer.getActiveCubeFace(),Zl=this._renderer.getActiveMipmapLevel(),Jl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(o);let c=this._allocateTargets();return c.depthBuffer=!0,this._sceneToCubeUV(e,n,r,c,l),t>0&&this._blur(c,0,0,t),this._applyPMREM(c),this._cleanup(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=lu(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=ou(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(ql,Yl,Zl),this._renderer.xr.enabled=Jl,e.scissorTest=!1,ja(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===tr||e.mapping===_i?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),ql=this._renderer.getRenderTarget(),Yl=this._renderer.getActiveCubeFace(),Zl=this._renderer.getActiveMipmapLevel(),Jl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:un,minFilter:un,generateMipmaps:!1,type:ir,format:tn,colorSpace:hi,depthBuffer:!1},r=au(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=au(e,t,n);let{_lodMax:s}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=(function(o){let l=[],c=[],a=[],h=o,d=o-4+1+iu.length;for(let u=0;u<d;u++){let p=Math.pow(2,h);c.push(p);let m=1/p;u>o-4?m=iu[u-o+4-1]:u===0&&(m=0),a.push(m);let v=1/(p-2),f=-v,g=1+v,x=[f,f,g,f,g,g,f,f,g,g,f,g],y=6,S=6,R=3,M=2,I=1,L=new Float32Array(R*S*y),P=new Float32Array(M*S*y),X=new Float32Array(I*S*y);for(let G=0;G<y;G++){let te=G%3*2/3-1,O=G>2?0:-1,N=[te,O,0,te+2/3,O,0,te+2/3,O+1,0,te,O,0,te+2/3,O+1,0,te,O+1,0];L.set(N,R*S*G),P.set(x,M*S*G);let B=[G,G,G,G,G,G];X.set(B,I*S*G)}let J=new je;J.setAttribute("position",new Rt(L,R)),J.setAttribute("uv",new Rt(P,M)),J.setAttribute("faceIndex",new Rt(X,I)),l.push(J),h>4&&h--}return{lodPlanes:l,sizeLods:c,sigmas:a}})(s)),this._blurMaterial=(function(o,l,c){let a=new Float32Array(es),h=new U(0,1,0);return new gt({name:"SphericalGaussianBlur",defines:{n:es,CUBEUV_TEXEL_WIDTH:1/l,CUBEUV_TEXEL_HEIGHT:1/c,CUBEUV_MAX_MIP:`${o}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:a},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:h}},vertexShader:ac(),fragmentShader:`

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
		`,blending:Jn,depthTest:!1,depthWrite:!1})})(s,e,t)}return r}_compileMaterial(e){let t=new qe(this._lodPlanes[0],e);this._renderer.compile(t,Xl)}_sceneToCubeUV(e,t,n,r,s){let o=new Tt(90,1,t,n),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],a=this._renderer,h=a.autoClear,d=a.toneMapping;a.getClearColor(ru),a.toneMapping=Un,a.autoClear=!1,a.state.buffers.depth.getReversed()&&(a.setRenderTarget(r),a.clearDepth(),a.setRenderTarget(null));let u=new at({name:"PMREM.Background",side:Pt,depthWrite:!1,depthTest:!1}),p=new qe(new Dn,u),m=!1,v=e.background;v?v.isColor&&(u.color.copy(v),e.background=null,m=!0):(u.color.copy(ru),m=!0);for(let f=0;f<6;f++){let g=f%3;g===0?(o.up.set(0,l[f],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x+c[f],s.y,s.z)):g===1?(o.up.set(0,0,l[f]),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y+c[f],s.z)):(o.up.set(0,l[f],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y,s.z+c[f]));let x=this._cubeSize;ja(r,g*x,f>2?x:0,x,x),a.setRenderTarget(r),m&&a.render(p,o),a.render(e,o)}p.geometry.dispose(),p.material.dispose(),a.toneMapping=d,a.autoClear=h,e.background=v}_textureToCubeUV(e,t){let n=this._renderer,r=e.mapping===tr||e.mapping===_i;r?(this._cubemapMaterial===null&&(this._cubemapMaterial=lu()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=ou());let s=r?this._cubemapMaterial:this._equirectMaterial,o=new qe(this._lodPlanes[0],s);s.uniforms.envMap.value=e;let l=this._cubeSize;ja(t,0,0,3*l,2*l),n.setRenderTarget(t),n.render(o,Xl)}_applyPMREM(e){let t=this._renderer,n=t.autoClear;t.autoClear=!1;let r=this._lodPlanes.length;for(let s=1;s<r;s++){let o=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),l=su[(r-s-1)%su.length];this._blur(e,s-1,s,o,l)}t.autoClear=n}_blur(e,t,n,r,s){let o=this._pingPongRenderTarget;this._halfBlur(e,o,t,n,r,"latitudinal",s),this._halfBlur(o,e,n,n,r,"longitudinal",s)}_halfBlur(e,t,n,r,s,o,l){let c=this._renderer,a=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=new qe(this._lodPlanes[r],a),d=a.uniforms,u=this._sizeLods[n]-1,p=isFinite(s)?Math.PI/(2*u):2*Math.PI/39,m=s/p,v=isFinite(s)?1+Math.floor(3*m):es;v>es&&console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${v} samples when the maximum is set to 20`);let f=[],g=0;for(let S=0;S<es;++S){let R=S/m,M=Math.exp(-R*R/2);f.push(M),S===0?g+=M:S<v&&(g+=2*M)}for(let S=0;S<f.length;S++)f[S]=f[S]/g;d.envMap.value=e.texture,d.samples.value=v,d.weights.value=f,d.latitudinal.value=o==="latitudinal",l&&(d.poleAxis.value=l);let{_lodMax:x}=this;d.dTheta.value=p,d.mipInt.value=x-n;let y=this._sizeLods[r];ja(t,3*y*(r>x-4?r-x+4:0),4*(this._cubeSize-y),3*y,2*y),c.setRenderTarget(t),c.render(h,Xl)}};function au(i,e,t){let n=new dn(i,e,t);return n.texture.mapping=Jr,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function ja(i,e,t,n,r){i.viewport.set(e,t,n,r),i.scissor.set(e,t,n,r)}function ou(){return new gt({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:ac(),fragmentShader:`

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
		`,blending:Jn,depthTest:!1,depthWrite:!1})}function lu(){return new gt({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:ac(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Jn,depthTest:!1,depthWrite:!1})}function ac(){return`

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
	`}function lp(i){let e=new WeakMap,t=null;function n(r){let s=r.target;s.removeEventListener("dispose",n);let o=e.get(s);o!==void 0&&(e.delete(s),o.dispose())}return{get:function(r){if(r&&r.isTexture){let s=r.mapping,o=s===Da||s===Ua,l=s===tr||s===_i;if(o||l){let c=e.get(r),a=c!==void 0?c.texture.pmremVersion:0;if(r.isRenderTargetTexture&&r.pmremVersion!==a)return t===null&&(t=new qa(i)),c=o?t.fromEquirectangular(r,c):t.fromCubemap(r,c),c.texture.pmremVersion=r.pmremVersion,e.set(r,c),c.texture;if(c!==void 0)return c.texture;{let h=r.image;return o&&h&&h.height>0||l&&h&&(function(d){let u=0,p=6;for(let m=0;m<p;m++)d[m]!==void 0&&u++;return u===p})(h)?(t===null&&(t=new qa(i)),c=o?t.fromEquirectangular(r):t.fromCubemap(r),c.texture.pmremVersion=r.pmremVersion,e.set(r,c),r.addEventListener("dispose",n),c.texture):null}}}return r},dispose:function(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}}}function cp(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let r;switch(n){case"WEBGL_depth_texture":r=i.getExtension("WEBGL_depth_texture")||i.getExtension("MOZ_WEBGL_depth_texture")||i.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":r=i.getExtension("EXT_texture_filter_anisotropic")||i.getExtension("MOZ_EXT_texture_filter_anisotropic")||i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":r=i.getExtension("WEBGL_compressed_texture_s3tc")||i.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":r=i.getExtension("WEBGL_compressed_texture_pvrtc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:r=i.getExtension(n)}return e[n]=r,r}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let r=t(n);return r===null&&Hi("THREE.WebGLRenderer: "+n+" extension not supported."),r}}}function hp(i,e,t,n){let r={},s=new WeakMap;function o(c){let a=c.target;a.index!==null&&e.remove(a.index);for(let d in a.attributes)e.remove(a.attributes[d]);a.removeEventListener("dispose",o),delete r[a.id];let h=s.get(a);h&&(e.remove(h),s.delete(a)),n.releaseStatesOfGeometry(a),a.isInstancedBufferGeometry===!0&&delete a._maxInstanceCount,t.memory.geometries--}function l(c){let a=[],h=c.index,d=c.attributes.position,u=0;if(h!==null){let v=h.array;u=h.version;for(let f=0,g=v.length;f<g;f+=3){let x=v[f+0],y=v[f+1],S=v[f+2];a.push(x,y,y,S,S,x)}}else{if(d===void 0)return;{let v=d.array;u=d.version;for(let f=0,g=v.length/3-1;f<g;f+=3){let x=f+0,y=f+1,S=f+2;a.push(x,y,y,S,S,x)}}}let p=new(Gl(a)?Rr:Cr)(a,1);p.version=u;let m=s.get(c);m&&e.remove(m),s.set(c,p)}return{get:function(c,a){return r[a.id]===!0||(a.addEventListener("dispose",o),r[a.id]=!0,t.memory.geometries++),a},update:function(c){let a=c.attributes;for(let h in a)e.update(a[h],i.ARRAY_BUFFER)},getWireframeAttribute:function(c){let a=s.get(c);if(a){let h=c.index;h!==null&&a.version<h.version&&l(c)}else l(c);return s.get(c)}}}function up(i,e,t){let n,r,s;function o(l,c,a){a!==0&&(i.drawElementsInstanced(n,c,r,l*s,a),t.update(c,n,a))}this.setMode=function(l){n=l},this.setIndex=function(l){r=l.type,s=l.bytesPerElement},this.render=function(l,c){i.drawElements(n,c,r,l*s),t.update(c,n,1)},this.renderInstances=o,this.renderMultiDraw=function(l,c,a){if(a===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,c,0,r,l,0,a);let h=0;for(let d=0;d<a;d++)h+=c[d];t.update(h,n,1)},this.renderMultiDrawInstances=function(l,c,a,h){if(a===0)return;let d=e.get("WEBGL_multi_draw");if(d===null)for(let u=0;u<l.length;u++)o(l[u]/s,c[u],h[u]);else{d.multiDrawElementsInstancedWEBGL(n,c,0,r,l,0,h,0,a);let u=0;for(let p=0;p<a;p++)u+=c[p]*h[p];t.update(u,n,1)}}}function dp(i){let e={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:{geometries:0,textures:0},render:e,programs:null,autoReset:!0,reset:function(){e.calls=0,e.triangles=0,e.points=0,e.lines=0},update:function(t,n,r){switch(e.calls++,n){case i.TRIANGLES:e.triangles+=r*(t/3);break;case i.LINES:e.lines+=r*(t/2);break;case i.LINE_STRIP:e.lines+=r*(t-1);break;case i.LINE_LOOP:e.lines+=r*t;break;case i.POINTS:e.points+=r*t;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",n)}}}}function pp(i,e,t){let n=new WeakMap,r=new Ke;return{update:function(s,o,l){let c=s.morphTargetInfluences,a=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,h=a!==void 0?a.length:0,d=n.get(o);if(d===void 0||d.count!==h){let L=function(){M.dispose(),n.delete(o),o.removeEventListener("dispose",L)};d!==void 0&&d.texture.dispose();let u=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,m=o.morphAttributes.color!==void 0,v=o.morphAttributes.position||[],f=o.morphAttributes.normal||[],g=o.morphAttributes.color||[],x=0;u===!0&&(x=1),p===!0&&(x=2),m===!0&&(x=3);let y=o.attributes.position.count*x,S=1;y>e.maxTextureSize&&(S=Math.ceil(y/e.maxTextureSize),y=e.maxTextureSize);let R=new Float32Array(y*S*4*h),M=new Ar(R,y,S,h);M.type=_n,M.needsUpdate=!0;let I=4*x;for(let P=0;P<h;P++){let X=v[P],J=f[P],G=g[P],te=y*S*4*P;for(let O=0;O<X.count;O++){let N=O*I;u===!0&&(r.fromBufferAttribute(X,O),R[te+N+0]=r.x,R[te+N+1]=r.y,R[te+N+2]=r.z,R[te+N+3]=0),p===!0&&(r.fromBufferAttribute(J,O),R[te+N+4]=r.x,R[te+N+5]=r.y,R[te+N+6]=r.z,R[te+N+7]=0),m===!0&&(r.fromBufferAttribute(G,O),R[te+N+8]=r.x,R[te+N+9]=r.y,R[te+N+10]=r.z,R[te+N+11]=G.itemSize===4?r.w:1)}}d={count:h,texture:M,size:new ue(y,S)},n.set(o,d),o.addEventListener("dispose",L)}if(s.isInstancedMesh===!0&&s.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",s.morphTexture,t);else{let u=0;for(let m=0;m<c.length;m++)u+=c[m];let p=o.morphTargetsRelative?1:1-u;l.getUniforms().setValue(i,"morphTargetBaseInfluence",p),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}}}function fp(i,e,t,n){let r=new WeakMap;function s(o){let l=o.target;l.removeEventListener("dispose",s),t.remove(l.instanceMatrix),l.instanceColor!==null&&t.remove(l.instanceColor)}return{update:function(o){let l=n.render.frame,c=o.geometry,a=e.get(o,c);if(r.get(a)!==l&&(e.update(a),r.set(a,l)),o.isInstancedMesh&&(o.hasEventListener("dispose",s)===!1&&o.addEventListener("dispose",s),r.get(o)!==l&&(t.update(o.instanceMatrix,i.ARRAY_BUFFER),o.instanceColor!==null&&t.update(o.instanceColor,i.ARRAY_BUFFER),r.set(o,l))),o.isSkinnedMesh){let h=o.skeleton;r.get(h)!==l&&(h.update(),r.set(h,l))}return a},dispose:function(){r=new WeakMap}}}var Au=new Dt,cu=new Dr(1,1),Cu=new Ar,Ru=new js,Pu=new Pr,hu=[],uu=[],du=new Float32Array(16),pu=new Float32Array(9),fu=new Float32Array(4);function lr(i,e,t){let n=i[0];if(n<=0||n>0)return i;let r=e*t,s=hu[r];if(s===void 0&&(s=new Float32Array(r),hu[r]=s),e!==0){n.toArray(s,0);for(let o=1,l=0;o!==e;++o)l+=t,i[o].toArray(s,l)}return s}function ut(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function dt(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function Za(i,e){let t=uu[e];t===void 0&&(t=new Int32Array(e),uu[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function mp(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function gp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ut(t,e))return;i.uniform2fv(this.addr,e),dt(t,e)}}function vp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)t[0]===e.r&&t[1]===e.g&&t[2]===e.b||(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(ut(t,e))return;i.uniform3fv(this.addr,e),dt(t,e)}}function _p(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ut(t,e))return;i.uniform4fv(this.addr,e),dt(t,e)}}function xp(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(ut(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),dt(t,e)}else{if(ut(t,n))return;fu.set(n),i.uniformMatrix2fv(this.addr,!1,fu),dt(t,n)}}function yp(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(ut(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),dt(t,e)}else{if(ut(t,n))return;pu.set(n),i.uniformMatrix3fv(this.addr,!1,pu),dt(t,n)}}function Mp(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(ut(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),dt(t,e)}else{if(ut(t,n))return;du.set(n),i.uniformMatrix4fv(this.addr,!1,du),dt(t,n)}}function bp(i,e){let t=this.cache;t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function Sp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ut(t,e))return;i.uniform2iv(this.addr,e),dt(t,e)}}function Tp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(ut(t,e))return;i.uniform3iv(this.addr,e),dt(t,e)}}function wp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ut(t,e))return;i.uniform4iv(this.addr,e),dt(t,e)}}function Ep(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function Ap(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ut(t,e))return;i.uniform2uiv(this.addr,e),dt(t,e)}}function Cp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(ut(t,e))return;i.uniform3uiv(this.addr,e),dt(t,e)}}function Rp(i,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ut(t,e))return;i.uniform4uiv(this.addr,e),dt(t,e)}}function Pp(i,e,t){let n=this.cache,r=t.allocateTextureUnit(),s;n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),this.type===i.SAMPLER_2D_SHADOW?(cu.compareFunction=zl,s=cu):s=Au,t.setTexture2D(e||s,r)}function Ip(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTexture3D(e||Ru,r)}function Lp(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTextureCube(e||Pu,r)}function Dp(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTexture2DArray(e||Cu,r)}function Up(i,e){i.uniform1fv(this.addr,e)}function Np(i,e){let t=lr(e,this.size,2);i.uniform2fv(this.addr,t)}function Fp(i,e){let t=lr(e,this.size,3);i.uniform3fv(this.addr,t)}function Op(i,e){let t=lr(e,this.size,4);i.uniform4fv(this.addr,t)}function Bp(i,e){let t=lr(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function zp(i,e){let t=lr(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function kp(i,e){let t=lr(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function Gp(i,e){i.uniform1iv(this.addr,e)}function Vp(i,e){i.uniform2iv(this.addr,e)}function Hp(i,e){i.uniform3iv(this.addr,e)}function Wp(i,e){i.uniform4iv(this.addr,e)}function jp(i,e){i.uniform1uiv(this.addr,e)}function Xp(i,e){i.uniform2uiv(this.addr,e)}function qp(i,e){i.uniform3uiv(this.addr,e)}function Yp(i,e){i.uniform4uiv(this.addr,e)}function Zp(i,e,t){let n=this.cache,r=e.length,s=Za(t,r);ut(n,s)||(i.uniform1iv(this.addr,s),dt(n,s));for(let o=0;o!==r;++o)t.setTexture2D(e[o]||Au,s[o])}function Jp(i,e,t){let n=this.cache,r=e.length,s=Za(t,r);ut(n,s)||(i.uniform1iv(this.addr,s),dt(n,s));for(let o=0;o!==r;++o)t.setTexture3D(e[o]||Ru,s[o])}function Kp(i,e,t){let n=this.cache,r=e.length,s=Za(t,r);ut(n,s)||(i.uniform1iv(this.addr,s),dt(n,s));for(let o=0;o!==r;++o)t.setTextureCube(e[o]||Pu,s[o])}function $p(i,e,t){let n=this.cache,r=e.length,s=Za(t,r);ut(n,s)||(i.uniform1iv(this.addr,s),dt(n,s));for(let o=0;o!==r;++o)t.setTexture2DArray(e[o]||Cu,s[o])}var $l=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=(function(r){switch(r){case 5126:return mp;case 35664:return gp;case 35665:return vp;case 35666:return _p;case 35674:return xp;case 35675:return yp;case 35676:return Mp;case 5124:case 35670:return bp;case 35667:case 35671:return Sp;case 35668:case 35672:return Tp;case 35669:case 35673:return wp;case 5125:return Ep;case 36294:return Ap;case 36295:return Cp;case 36296:return Rp;case 35678:case 36198:case 36298:case 36306:case 35682:return Pp;case 35679:case 36299:case 36307:return Ip;case 35680:case 36300:case 36308:case 36293:return Lp;case 36289:case 36303:case 36311:case 36292:return Dp}})(t.type)}},Ql=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=(function(r){switch(r){case 5126:return Up;case 35664:return Np;case 35665:return Fp;case 35666:return Op;case 35674:return Bp;case 35675:return zp;case 35676:return kp;case 5124:case 35670:return Gp;case 35667:case 35671:return Vp;case 35668:case 35672:return Hp;case 35669:case 35673:return Wp;case 5125:return jp;case 36294:return Xp;case 36295:return qp;case 36296:return Yp;case 35678:case 36198:case 36298:case 36306:case 35682:return Zp;case 35679:case 36299:case 36307:return Jp;case 35680:case 36300:case 36308:case 36293:return Kp;case 36289:case 36303:case 36311:case 36292:return $p}})(t.type)}},ec=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let s=0,o=r.length;s!==o;++s){let l=r[s];l.setValue(e,t[l.id],n)}}},Kl=/(\w+)(\])?(\[|\.)?/g;function mu(i,e){i.seq.push(e),i.map[e.id]=e}function Qp(i,e,t){let n=i.name,r=n.length;for(Kl.lastIndex=0;;){let s=Kl.exec(n),o=Kl.lastIndex,l=s[1],c=s[2]==="]",a=s[3];if(c&&(l|=0),a===void 0||a==="["&&o+2===r){mu(t,a===void 0?new $l(l,i,e):new Ql(l,i,e));break}{let h=t.map[l];h===void 0&&(h=new ec(l),mu(t,h)),t=h}}}var or=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let s=e.getActiveUniform(t,r);Qp(s,e.getUniformLocation(t,s.name),this)}}setValue(e,t,n,r){let s=this.map[t];s!==void 0&&s.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let s=0,o=t.length;s!==o;++s){let l=t[s],c=n[l.id];c.needsUpdate!==!1&&l.setValue(e,c.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,s=e.length;r!==s;++r){let o=e[r];o.id in t&&n.push(o)}return n}};function gu(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var ef=0,vu=new Fe;function _u(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=(i.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let s=/ERROR: 0:(\d+)/.exec(r);if(s){let o=parseInt(s[1]);return t.toUpperCase()+`

`+r+`

`+(function(l,c){let a=l.split(`
`),h=[],d=Math.max(c-6,0),u=Math.min(c+6,a.length);for(let p=d;p<u;p++){let m=p+1;h.push(`${m===c?">":" "} ${m}: ${a[p]}`)}return h.join(`
`)})(i.getShaderSource(e),o)}return r}function tf(i,e){let t=(function(n){Xe._getMatrix(vu,Xe.workingColorSpace,n);let r=`mat3( ${vu.elements.map(s=>s.toFixed(4))} )`;switch(Xe.getTransfer(n)){case Tr:return[r,"LinearTransferOETF"];case Ye:return[r,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",n),[r,"LinearTransferOETF"]}})(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function nf(i,e){let t;switch(e){case Ch:t="Linear";break;case Rh:t="Reinhard";break;case Ph:t="Cineon";break;case Ih:t="ACESFilmic";break;case Dh:t="AgX";break;case Uh:t="Neutral";break;case Lh:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var Xa=new U;function rf(){return Xe.getLuminanceCoefficients(Xa),["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${Xa.x.toFixed(4)}, ${Xa.y.toFixed(4)}, ${Xa.z.toFixed(4)} );`,"	return dot( weights, rgb );","}"].join(`
`)}function ts(i){return i!==""}function xu(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function yu(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var sf=/^[ \t]*#include +<([\w\d./]+)>/gm;function tc(i){return i.replace(sf,of)}var af=new Map;function of(i,e){let t=Oe[e];if(t===void 0){let n=af.get(e);if(n===void 0)throw new Error("Can not resolve #include <"+e+">");t=Oe[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n)}return tc(t)}var lf=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Mu(i){return i.replace(lf,cf)}function cf(i,e,t,n){let r="";for(let s=parseInt(e);s<parseInt(t);s++)r+=n.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return r}function bu(i){let e=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?e+=`
#define HIGH_PRECISION`:i.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function hf(i,e,t,n){let r=i.getContext(),s=t.defines,o=t.vertexShader,l=t.fragmentShader,c=(function(J){let G="SHADOWMAP_TYPE_BASIC";return J.shadowMapType===el?G="SHADOWMAP_TYPE_PCF":J.shadowMapType===rh?G="SHADOWMAP_TYPE_PCF_SOFT":J.shadowMapType===gn&&(G="SHADOWMAP_TYPE_VSM"),G})(t),a=(function(J){let G="ENVMAP_TYPE_CUBE";if(J.envMap)switch(J.envMapMode){case tr:case _i:G="ENVMAP_TYPE_CUBE";break;case Jr:G="ENVMAP_TYPE_CUBE_UV"}return G})(t),h=(function(J){let G="ENVMAP_MODE_REFLECTION";return J.envMap&&J.envMapMode===_i&&(G="ENVMAP_MODE_REFRACTION"),G})(t),d=(function(J){let G="ENVMAP_BLENDING_NONE";if(J.envMap)switch(J.combine){case wh:G="ENVMAP_BLENDING_MULTIPLY";break;case Eh:G="ENVMAP_BLENDING_MIX";break;case Ah:G="ENVMAP_BLENDING_ADD"}return G})(t),u=(function(J){let G=J.envMapCubeUVHeight;if(G===null)return null;let te=Math.log2(G)-2,O=1/G;return{texelWidth:1/(3*Math.max(Math.pow(2,te),112)),texelHeight:O,maxMip:te}})(t),p=(function(J){return[J.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",J.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(ts).join(`
`)})(t),m=(function(J){let G=[];for(let te in J){let O=J[te];O!==!1&&G.push("#define "+te+" "+O)}return G.join(`
`)})(s),v=r.createProgram(),f,g,x=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(f=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(ts).join(`
`),f.length>0&&(f+=`
`),g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(ts).join(`
`),g.length>0&&(g+=`
`)):(f=[bu(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ts).join(`
`),g=[bu(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+a:"",t.envMap?"#define "+h:"",t.envMap?"#define "+d:"",u?"#define CUBEUV_TEXEL_WIDTH "+u.texelWidth:"",u?"#define CUBEUV_TEXEL_HEIGHT "+u.texelHeight:"",u?"#define CUBEUV_MAX_MIP "+u.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Un?"#define TONE_MAPPING":"",t.toneMapping!==Un?Oe.tonemapping_pars_fragment:"",t.toneMapping!==Un?nf("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Oe.colorspace_pars_fragment,tf("linearToOutputTexel",t.outputColorSpace),rf(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(ts).join(`
`)),o=tc(o),o=xu(o,t),o=yu(o,t),l=tc(l),l=xu(l,t),l=yu(l,t),o=Mu(o),l=Mu(l),t.isRawShaderMaterial!==!0&&(x=`#version 300 es
`,f=[p,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+f,g=["#define varying in",t.glslVersion===kl?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===kl?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let y=x+f+o,S=x+g+l,R=gu(r,r.VERTEX_SHADER,y),M=gu(r,r.FRAGMENT_SHADER,S);function I(J){if(i.debug.checkShaderErrors){let G=r.getProgramInfoLog(v)||"",te=r.getShaderInfoLog(R)||"",O=r.getShaderInfoLog(M)||"",N=G.trim(),B=te.trim(),q=O.trim(),Z=!0,re=!0;if(r.getProgramParameter(v,r.LINK_STATUS)===!1)if(Z=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(r,v,R,M);else{let ae=_u(r,R,"vertex"),de=_u(r,M,"fragment");console.error("THREE.WebGLProgram: Shader Error "+r.getError()+" - VALIDATE_STATUS "+r.getProgramParameter(v,r.VALIDATE_STATUS)+`

Material Name: `+J.name+`
Material Type: `+J.type+`

Program Info Log: `+N+`
`+ae+`
`+de)}else N!==""?console.warn("THREE.WebGLProgram: Program Info Log:",N):B!==""&&q!==""||(re=!1);re&&(J.diagnostics={runnable:Z,programLog:N,vertexShader:{log:B,prefix:f},fragmentShader:{log:q,prefix:g}})}r.deleteShader(R),r.deleteShader(M),L=new or(r,v),P=(function(G,te){let O={},N=G.getProgramParameter(te,G.ACTIVE_ATTRIBUTES);for(let B=0;B<N;B++){let q=G.getActiveAttrib(te,B),Z=q.name,re=1;q.type===G.FLOAT_MAT2&&(re=2),q.type===G.FLOAT_MAT3&&(re=3),q.type===G.FLOAT_MAT4&&(re=4),O[Z]={type:q.type,location:G.getAttribLocation(te,Z),locationSize:re}}return O})(r,v)}let L,P;r.attachShader(v,R),r.attachShader(v,M),t.index0AttributeName!==void 0?r.bindAttribLocation(v,0,t.index0AttributeName):t.morphTargets===!0&&r.bindAttribLocation(v,0,"position"),r.linkProgram(v),this.getUniforms=function(){return L===void 0&&I(this),L},this.getAttributes=function(){return P===void 0&&I(this),P};let X=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return X===!1&&(X=r.getProgramParameter(v,37297)),X},this.destroy=function(){n.releaseStatesOfProgram(this),r.deleteProgram(v),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=ef++,this.cacheKey=e,this.usedTimes=1,this.program=v,this.vertexShader=R,this.fragmentShader=M,this}var uf=0,nc=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,n=e.fragmentShader,r=this._getShaderStage(t),s=this._getShaderStage(n),o=this._getShaderCacheForMaterial(e);return o.has(r)===!1&&(o.add(r),r.usedTimes++),o.has(s)===!1&&(o.add(s),s.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new ic(e),t.set(e,n)),n}},ic=class{constructor(e){this.id=uf++,this.code=e,this.usedTimes=0}};function df(i,e,t,n,r,s,o){let l=new ji,c=new nc,a=new Set,h=[],d=r.logarithmicDepthBuffer,u=r.vertexTextures,p=r.precision,m={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function v(f){return a.add(f),f===0?"uv":`uv${f}`}return{getParameters:function(f,g,x,y,S){let R=y.fog,M=S.geometry,I=f.isMeshStandardMaterial?y.environment:null,L=(f.isMeshStandardMaterial?t:e).get(f.envMap||I),P=L&&L.mapping===Jr?L.image.height:null,X=m[f.type];f.precision!==null&&(p=r.getMaxPrecision(f.precision),p!==f.precision&&console.warn("THREE.WebGLProgram.getParameters:",f.precision,"not supported, using",p,"instead."));let J=M.morphAttributes.position||M.morphAttributes.normal||M.morphAttributes.color,G=J!==void 0?J.length:0,te,O,N,B,q=0;if(M.morphAttributes.position!==void 0&&(q=1),M.morphAttributes.normal!==void 0&&(q=2),M.morphAttributes.color!==void 0&&(q=3),X){let Mt=xn[X];te=Mt.vertexShader,O=Mt.fragmentShader}else te=f.vertexShader,O=f.fragmentShader,c.update(f),N=c.getVertexShaderID(f),B=c.getFragmentShaderID(f);let Z=i.getRenderTarget(),re=i.state.buffers.depth.getReversed(),ae=S.isInstancedMesh===!0,de=S.isBatchedMesh===!0,Y=!!f.map,H=!!f.matcap,K=!!L,$=!!f.aoMap,le=!!f.lightMap,oe=!!f.bumpMap,E=!!f.normalMap,C=!!f.displacementMap,V=!!f.emissiveMap,T=!!f.metalnessMap,_=!!f.roughnessMap,b=f.anisotropy>0,A=f.clearcoat>0,w=f.dispersion>0,k=f.iridescence>0,F=f.sheen>0,z=f.transmission>0,W=b&&!!f.anisotropyMap,ie=A&&!!f.clearcoatMap,Q=A&&!!f.clearcoatNormalMap,he=A&&!!f.clearcoatRoughnessMap,me=k&&!!f.iridescenceMap,ge=k&&!!f.iridescenceThicknessMap,_e=F&&!!f.sheenColorMap,Ee=F&&!!f.sheenRoughnessMap,Te=!!f.specularMap,fe=!!f.specularColorMap,Me=!!f.specularIntensityMap,we=z&&!!f.transmissionMap,Ze=z&&!!f.thicknessMap,xe=!!f.gradientMap,Ve=!!f.alphaMap,Be=f.alphaTest>0,qt=!!f.alphaHash,bn=!!f.extensions,j=Un;f.toneMapped&&(Z!==null&&Z.isXRRenderTarget!==!0||(j=i.toneMapping));let ft={shaderID:X,shaderType:f.type,shaderName:f.name,vertexShader:te,fragmentShader:O,defines:f.defines,customVertexShaderID:N,customFragmentShaderID:B,isRawShaderMaterial:f.isRawShaderMaterial===!0,glslVersion:f.glslVersion,precision:p,batching:de,batchingColor:de&&S._colorsTexture!==null,instancing:ae,instancingColor:ae&&S.instanceColor!==null,instancingMorph:ae&&S.morphTexture!==null,supportsVertexTextures:u,outputColorSpace:Z===null?i.outputColorSpace:Z.isXRRenderTarget===!0?Z.texture.colorSpace:hi,alphaToCoverage:!!f.alphaToCoverage,map:Y,matcap:H,envMap:K,envMapMode:K&&L.mapping,envMapCubeUVHeight:P,aoMap:$,lightMap:le,bumpMap:oe,normalMap:E,displacementMap:u&&C,emissiveMap:V,normalMapObjectSpace:E&&f.normalMapType===Gh,normalMapTangentSpace:E&&f.normalMapType===kh,metalnessMap:T,roughnessMap:_,anisotropy:b,anisotropyMap:W,clearcoat:A,clearcoatMap:ie,clearcoatNormalMap:Q,clearcoatRoughnessMap:he,dispersion:w,iridescence:k,iridescenceMap:me,iridescenceThicknessMap:ge,sheen:F,sheenColorMap:_e,sheenRoughnessMap:Ee,specularMap:Te,specularColorMap:fe,specularIntensityMap:Me,transmission:z,transmissionMap:we,thicknessMap:Ze,gradientMap:xe,opaque:f.transparent===!1&&f.blending===vi&&f.alphaToCoverage===!1,alphaMap:Ve,alphaTest:Be,alphaHash:qt,combine:f.combine,mapUv:Y&&v(f.map.channel),aoMapUv:$&&v(f.aoMap.channel),lightMapUv:le&&v(f.lightMap.channel),bumpMapUv:oe&&v(f.bumpMap.channel),normalMapUv:E&&v(f.normalMap.channel),displacementMapUv:C&&v(f.displacementMap.channel),emissiveMapUv:V&&v(f.emissiveMap.channel),metalnessMapUv:T&&v(f.metalnessMap.channel),roughnessMapUv:_&&v(f.roughnessMap.channel),anisotropyMapUv:W&&v(f.anisotropyMap.channel),clearcoatMapUv:ie&&v(f.clearcoatMap.channel),clearcoatNormalMapUv:Q&&v(f.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:he&&v(f.clearcoatRoughnessMap.channel),iridescenceMapUv:me&&v(f.iridescenceMap.channel),iridescenceThicknessMapUv:ge&&v(f.iridescenceThicknessMap.channel),sheenColorMapUv:_e&&v(f.sheenColorMap.channel),sheenRoughnessMapUv:Ee&&v(f.sheenRoughnessMap.channel),specularMapUv:Te&&v(f.specularMap.channel),specularColorMapUv:fe&&v(f.specularColorMap.channel),specularIntensityMapUv:Me&&v(f.specularIntensityMap.channel),transmissionMapUv:we&&v(f.transmissionMap.channel),thicknessMapUv:Ze&&v(f.thicknessMap.channel),alphaMapUv:Ve&&v(f.alphaMap.channel),vertexTangents:!!M.attributes.tangent&&(E||b),vertexColors:f.vertexColors,vertexAlphas:f.vertexColors===!0&&!!M.attributes.color&&M.attributes.color.itemSize===4,pointsUvs:S.isPoints===!0&&!!M.attributes.uv&&(Y||Ve),fog:!!R,useFog:f.fog===!0,fogExp2:!!R&&R.isFogExp2,flatShading:f.flatShading===!0&&f.wireframe===!1,sizeAttenuation:f.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:re,skinning:S.isSkinnedMesh===!0,morphTargets:M.morphAttributes.position!==void 0,morphNormals:M.morphAttributes.normal!==void 0,morphColors:M.morphAttributes.color!==void 0,morphTargetsCount:G,morphTextureStride:q,numDirLights:g.directional.length,numPointLights:g.point.length,numSpotLights:g.spot.length,numSpotLightMaps:g.spotLightMap.length,numRectAreaLights:g.rectArea.length,numHemiLights:g.hemi.length,numDirLightShadows:g.directionalShadowMap.length,numPointLightShadows:g.pointShadowMap.length,numSpotLightShadows:g.spotShadowMap.length,numSpotLightShadowsWithMaps:g.numSpotLightShadowsWithMaps,numLightProbes:g.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:f.dithering,shadowMapEnabled:i.shadowMap.enabled&&x.length>0,shadowMapType:i.shadowMap.type,toneMapping:j,decodeVideoTexture:Y&&f.map.isVideoTexture===!0&&Xe.getTransfer(f.map.colorSpace)===Ye,decodeVideoTextureEmissive:V&&f.emissiveMap.isVideoTexture===!0&&Xe.getTransfer(f.emissiveMap.colorSpace)===Ye,premultipliedAlpha:f.premultipliedAlpha,doubleSided:f.side===rt,flipSided:f.side===Pt,useDepthPacking:f.depthPacking>=0,depthPacking:f.depthPacking||0,index0AttributeName:f.index0AttributeName,extensionClipCullDistance:bn&&f.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(bn&&f.extensions.multiDraw===!0||de)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:f.customProgramCacheKey()};return ft.vertexUv1s=a.has(1),ft.vertexUv2s=a.has(2),ft.vertexUv3s=a.has(3),a.clear(),ft},getProgramCacheKey:function(f){let g=[];if(f.shaderID?g.push(f.shaderID):(g.push(f.customVertexShaderID),g.push(f.customFragmentShaderID)),f.defines!==void 0)for(let x in f.defines)g.push(x),g.push(f.defines[x]);return f.isRawShaderMaterial===!1&&((function(x,y){x.push(y.precision),x.push(y.outputColorSpace),x.push(y.envMapMode),x.push(y.envMapCubeUVHeight),x.push(y.mapUv),x.push(y.alphaMapUv),x.push(y.lightMapUv),x.push(y.aoMapUv),x.push(y.bumpMapUv),x.push(y.normalMapUv),x.push(y.displacementMapUv),x.push(y.emissiveMapUv),x.push(y.metalnessMapUv),x.push(y.roughnessMapUv),x.push(y.anisotropyMapUv),x.push(y.clearcoatMapUv),x.push(y.clearcoatNormalMapUv),x.push(y.clearcoatRoughnessMapUv),x.push(y.iridescenceMapUv),x.push(y.iridescenceThicknessMapUv),x.push(y.sheenColorMapUv),x.push(y.sheenRoughnessMapUv),x.push(y.specularMapUv),x.push(y.specularColorMapUv),x.push(y.specularIntensityMapUv),x.push(y.transmissionMapUv),x.push(y.thicknessMapUv),x.push(y.combine),x.push(y.fogExp2),x.push(y.sizeAttenuation),x.push(y.morphTargetsCount),x.push(y.morphAttributeCount),x.push(y.numDirLights),x.push(y.numPointLights),x.push(y.numSpotLights),x.push(y.numSpotLightMaps),x.push(y.numHemiLights),x.push(y.numRectAreaLights),x.push(y.numDirLightShadows),x.push(y.numPointLightShadows),x.push(y.numSpotLightShadows),x.push(y.numSpotLightShadowsWithMaps),x.push(y.numLightProbes),x.push(y.shadowMapType),x.push(y.toneMapping),x.push(y.numClippingPlanes),x.push(y.numClipIntersection),x.push(y.depthPacking)})(g,f),(function(x,y){l.disableAll(),y.supportsVertexTextures&&l.enable(0),y.instancing&&l.enable(1),y.instancingColor&&l.enable(2),y.instancingMorph&&l.enable(3),y.matcap&&l.enable(4),y.envMap&&l.enable(5),y.normalMapObjectSpace&&l.enable(6),y.normalMapTangentSpace&&l.enable(7),y.clearcoat&&l.enable(8),y.iridescence&&l.enable(9),y.alphaTest&&l.enable(10),y.vertexColors&&l.enable(11),y.vertexAlphas&&l.enable(12),y.vertexUv1s&&l.enable(13),y.vertexUv2s&&l.enable(14),y.vertexUv3s&&l.enable(15),y.vertexTangents&&l.enable(16),y.anisotropy&&l.enable(17),y.alphaHash&&l.enable(18),y.batching&&l.enable(19),y.dispersion&&l.enable(20),y.batchingColor&&l.enable(21),y.gradientMap&&l.enable(22),x.push(l.mask),l.disableAll(),y.fog&&l.enable(0),y.useFog&&l.enable(1),y.flatShading&&l.enable(2),y.logarithmicDepthBuffer&&l.enable(3),y.reversedDepthBuffer&&l.enable(4),y.skinning&&l.enable(5),y.morphTargets&&l.enable(6),y.morphNormals&&l.enable(7),y.morphColors&&l.enable(8),y.premultipliedAlpha&&l.enable(9),y.shadowMapEnabled&&l.enable(10),y.doubleSided&&l.enable(11),y.flipSided&&l.enable(12),y.useDepthPacking&&l.enable(13),y.dithering&&l.enable(14),y.transmission&&l.enable(15),y.sheen&&l.enable(16),y.opaque&&l.enable(17),y.pointsUvs&&l.enable(18),y.decodeVideoTexture&&l.enable(19),y.decodeVideoTextureEmissive&&l.enable(20),y.alphaToCoverage&&l.enable(21),x.push(l.mask)})(g,f),g.push(i.outputColorSpace)),g.push(f.customProgramCacheKey),g.join()},getUniforms:function(f){let g=m[f.type],x;if(g){let y=xn[g];x=$h.clone(y.uniforms)}else x=f.uniforms;return x},acquireProgram:function(f,g){let x;for(let y=0,S=h.length;y<S;y++){let R=h[y];if(R.cacheKey===g){x=R,++x.usedTimes;break}}return x===void 0&&(x=new hf(i,g,f,s),h.push(x)),x},releaseProgram:function(f){if(--f.usedTimes===0){let g=h.indexOf(f);h[g]=h[h.length-1],h.pop(),f.destroy()}},releaseShaderCache:function(f){c.remove(f)},programs:h,dispose:function(){c.dispose()}}}function pf(){let i=new WeakMap;return{has:function(e){return i.has(e)},get:function(e){let t=i.get(e);return t===void 0&&(t={},i.set(e,t)),t},remove:function(e){i.delete(e)},update:function(e,t,n){i.get(e)[t]=n},dispose:function(){i=new WeakMap}}}function ff(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.z!==e.z?i.z-e.z:i.id-e.id}function Su(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function Tu(){let i=[],e=0,t=[],n=[],r=[];function s(o,l,c,a,h,d){let u=i[e];return u===void 0?(u={id:o.id,object:o,geometry:l,material:c,groupOrder:a,renderOrder:o.renderOrder,z:h,group:d},i[e]=u):(u.id=o.id,u.object=o,u.geometry=l,u.material=c,u.groupOrder=a,u.renderOrder=o.renderOrder,u.z=h,u.group=d),e++,u}return{opaque:t,transmissive:n,transparent:r,init:function(){e=0,t.length=0,n.length=0,r.length=0},push:function(o,l,c,a,h,d){let u=s(o,l,c,a,h,d);c.transmission>0?n.push(u):c.transparent===!0?r.push(u):t.push(u)},unshift:function(o,l,c,a,h,d){let u=s(o,l,c,a,h,d);c.transmission>0?n.unshift(u):c.transparent===!0?r.unshift(u):t.unshift(u)},finish:function(){for(let o=e,l=i.length;o<l;o++){let c=i[o];if(c.id===null)break;c.id=null,c.object=null,c.geometry=null,c.material=null,c.group=null}},sort:function(o,l){t.length>1&&t.sort(o||ff),n.length>1&&n.sort(l||Su),r.length>1&&r.sort(l||Su)}}}function mf(){let i=new WeakMap;return{get:function(e,t){let n=i.get(e),r;return n===void 0?(r=new Tu,i.set(e,[r])):t>=n.length?(r=new Tu,n.push(r)):r=n[t],r},dispose:function(){i=new WeakMap}}}function gf(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new U,color:new Ce};break;case"SpotLight":t={position:new U,direction:new U,color:new Ce,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new U,color:new Ce,distance:0,decay:0};break;case"HemisphereLight":t={direction:new U,skyColor:new Ce,groundColor:new Ce};break;case"RectAreaLight":t={color:new Ce,position:new U,halfWidth:new U,halfHeight:new U}}return i[e.id]=t,t}}}var vf=0;function _f(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function xf(i){let e=new gf,t=(function(){let l={};return{get:function(c){if(l[c.id]!==void 0)return l[c.id];let a;switch(c.type){case"DirectionalLight":case"SpotLight":a={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ue};break;case"PointLight":a={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ue,shadowCameraNear:1,shadowCameraFar:1e3}}return l[c.id]=a,a}}})(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)n.probe.push(new U);let r=new U,s=new Ne,o=new Ne;return{setup:function(l){let c=0,a=0,h=0;for(let I=0;I<9;I++)n.probe[I].set(0,0,0);let d=0,u=0,p=0,m=0,v=0,f=0,g=0,x=0,y=0,S=0,R=0;l.sort(_f);for(let I=0,L=l.length;I<L;I++){let P=l[I],X=P.color,J=P.intensity,G=P.distance,te=P.shadow&&P.shadow.map?P.shadow.map.texture:null;if(P.isAmbientLight)c+=X.r*J,a+=X.g*J,h+=X.b*J;else if(P.isLightProbe){for(let O=0;O<9;O++)n.probe[O].addScaledVector(P.sh.coefficients[O],J);R++}else if(P.isDirectionalLight){let O=e.get(P);if(O.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let N=P.shadow,B=t.get(P);B.shadowIntensity=N.intensity,B.shadowBias=N.bias,B.shadowNormalBias=N.normalBias,B.shadowRadius=N.radius,B.shadowMapSize=N.mapSize,n.directionalShadow[d]=B,n.directionalShadowMap[d]=te,n.directionalShadowMatrix[d]=P.shadow.matrix,f++}n.directional[d]=O,d++}else if(P.isSpotLight){let O=e.get(P);O.position.setFromMatrixPosition(P.matrixWorld),O.color.copy(X).multiplyScalar(J),O.distance=G,O.coneCos=Math.cos(P.angle),O.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),O.decay=P.decay,n.spot[p]=O;let N=P.shadow;if(P.map&&(n.spotLightMap[y]=P.map,y++,N.updateMatrices(P),P.castShadow&&S++),n.spotLightMatrix[p]=N.matrix,P.castShadow){let B=t.get(P);B.shadowIntensity=N.intensity,B.shadowBias=N.bias,B.shadowNormalBias=N.normalBias,B.shadowRadius=N.radius,B.shadowMapSize=N.mapSize,n.spotShadow[p]=B,n.spotShadowMap[p]=te,x++}p++}else if(P.isRectAreaLight){let O=e.get(P);O.color.copy(X).multiplyScalar(J),O.halfWidth.set(.5*P.width,0,0),O.halfHeight.set(0,.5*P.height,0),n.rectArea[m]=O,m++}else if(P.isPointLight){let O=e.get(P);if(O.color.copy(P.color).multiplyScalar(P.intensity),O.distance=P.distance,O.decay=P.decay,P.castShadow){let N=P.shadow,B=t.get(P);B.shadowIntensity=N.intensity,B.shadowBias=N.bias,B.shadowNormalBias=N.normalBias,B.shadowRadius=N.radius,B.shadowMapSize=N.mapSize,B.shadowCameraNear=N.camera.near,B.shadowCameraFar=N.camera.far,n.pointShadow[u]=B,n.pointShadowMap[u]=te,n.pointShadowMatrix[u]=P.shadow.matrix,g++}n.point[u]=O,u++}else if(P.isHemisphereLight){let O=e.get(P);O.skyColor.copy(P.color).multiplyScalar(J),O.groundColor.copy(P.groundColor).multiplyScalar(J),n.hemi[v]=O,v++}}m>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=ve.LTC_FLOAT_1,n.rectAreaLTC2=ve.LTC_FLOAT_2):(n.rectAreaLTC1=ve.LTC_HALF_1,n.rectAreaLTC2=ve.LTC_HALF_2)),n.ambient[0]=c,n.ambient[1]=a,n.ambient[2]=h;let M=n.hash;M.directionalLength===d&&M.pointLength===u&&M.spotLength===p&&M.rectAreaLength===m&&M.hemiLength===v&&M.numDirectionalShadows===f&&M.numPointShadows===g&&M.numSpotShadows===x&&M.numSpotMaps===y&&M.numLightProbes===R||(n.directional.length=d,n.spot.length=p,n.rectArea.length=m,n.point.length=u,n.hemi.length=v,n.directionalShadow.length=f,n.directionalShadowMap.length=f,n.pointShadow.length=g,n.pointShadowMap.length=g,n.spotShadow.length=x,n.spotShadowMap.length=x,n.directionalShadowMatrix.length=f,n.pointShadowMatrix.length=g,n.spotLightMatrix.length=x+y-S,n.spotLightMap.length=y,n.numSpotLightShadowsWithMaps=S,n.numLightProbes=R,M.directionalLength=d,M.pointLength=u,M.spotLength=p,M.rectAreaLength=m,M.hemiLength=v,M.numDirectionalShadows=f,M.numPointShadows=g,M.numSpotShadows=x,M.numSpotMaps=y,M.numLightProbes=R,n.version=vf++)},setupView:function(l,c){let a=0,h=0,d=0,u=0,p=0,m=c.matrixWorldInverse;for(let v=0,f=l.length;v<f;v++){let g=l[v];if(g.isDirectionalLight){let x=n.directional[a];x.direction.setFromMatrixPosition(g.matrixWorld),r.setFromMatrixPosition(g.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(m),a++}else if(g.isSpotLight){let x=n.spot[d];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(m),x.direction.setFromMatrixPosition(g.matrixWorld),r.setFromMatrixPosition(g.target.matrixWorld),x.direction.sub(r),x.direction.transformDirection(m),d++}else if(g.isRectAreaLight){let x=n.rectArea[u];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(m),o.identity(),s.copy(g.matrixWorld),s.premultiply(m),o.extractRotation(s),x.halfWidth.set(.5*g.width,0,0),x.halfHeight.set(0,.5*g.height,0),x.halfWidth.applyMatrix4(o),x.halfHeight.applyMatrix4(o),u++}else if(g.isPointLight){let x=n.point[h];x.position.setFromMatrixPosition(g.matrixWorld),x.position.applyMatrix4(m),h++}else if(g.isHemisphereLight){let x=n.hemi[p];x.direction.setFromMatrixPosition(g.matrixWorld),x.direction.transformDirection(m),p++}}},state:n}}function wu(i){let e=new xf(i),t=[],n=[],r={lightsArray:t,shadowsArray:n,camera:null,lights:e,transmissionRenderTarget:{}};return{init:function(s){r.camera=s,t.length=0,n.length=0},state:r,setupLights:function(){e.setup(t)},setupLightsView:function(s){e.setupView(t,s)},pushLight:function(s){t.push(s)},pushShadow:function(s){n.push(s)}}}function yf(i){let e=new WeakMap;return{get:function(t,n=0){let r=e.get(t),s;return r===void 0?(s=new wu(i),e.set(t,[s])):n>=r.length?(s=new wu(i),r.push(s)):s=r[n],s},dispose:function(){e=new WeakMap}}}function Mf(i,e,t){let n=new qn,r=new ue,s=new ue,o=new Ke,l=new fa({depthPacking:zh}),c=new ma,a={},h=t.maxTextureSize,d={[gi]:Pt,[Pt]:gi,[rt]:rt},u=new gt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ue},radius:{value:4}},vertexShader:`void main() {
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
}`}),p=u.clone();p.defines.HORIZONTAL_PASS=1;let m=new je;m.setAttribute("position",new Rt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let v=new qe(m,u),f=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=el;let g=this.type;function x(M,I){let L=e.update(v);u.defines.VSM_SAMPLES!==M.blurSamples&&(u.defines.VSM_SAMPLES=M.blurSamples,p.defines.VSM_SAMPLES=M.blurSamples,u.needsUpdate=!0,p.needsUpdate=!0),M.mapPass===null&&(M.mapPass=new dn(r.x,r.y)),u.uniforms.shadow_pass.value=M.map.texture,u.uniforms.resolution.value=M.mapSize,u.uniforms.radius.value=M.radius,i.setRenderTarget(M.mapPass),i.clear(),i.renderBufferDirect(I,null,L,u,v,null),p.uniforms.shadow_pass.value=M.mapPass.texture,p.uniforms.resolution.value=M.mapSize,p.uniforms.radius.value=M.radius,i.setRenderTarget(M.map),i.clear(),i.renderBufferDirect(I,null,L,p,v,null)}function y(M,I,L,P){let X=null,J=L.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(J!==void 0)X=J;else if(X=L.isPointLight===!0?c:l,i.localClippingEnabled&&I.clipShadows===!0&&Array.isArray(I.clippingPlanes)&&I.clippingPlanes.length!==0||I.displacementMap&&I.displacementScale!==0||I.alphaMap&&I.alphaTest>0||I.map&&I.alphaTest>0||I.alphaToCoverage===!0){let G=X.uuid,te=I.uuid,O=a[G];O===void 0&&(O={},a[G]=O);let N=O[te];N===void 0&&(N=X.clone(),O[te]=N,I.addEventListener("dispose",R)),X=N}return X.visible=I.visible,X.wireframe=I.wireframe,X.side=P===gn?I.shadowSide!==null?I.shadowSide:I.side:I.shadowSide!==null?I.shadowSide:d[I.side],X.alphaMap=I.alphaMap,X.alphaTest=I.alphaToCoverage===!0?.5:I.alphaTest,X.map=I.map,X.clipShadows=I.clipShadows,X.clippingPlanes=I.clippingPlanes,X.clipIntersection=I.clipIntersection,X.displacementMap=I.displacementMap,X.displacementScale=I.displacementScale,X.displacementBias=I.displacementBias,X.wireframeLinewidth=I.wireframeLinewidth,X.linewidth=I.linewidth,L.isPointLight===!0&&X.isMeshDistanceMaterial===!0&&(i.properties.get(X).light=L),X}function S(M,I,L,P,X){if(M.visible===!1)return;if(M.layers.test(I.layers)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&X===gn)&&(!M.frustumCulled||n.intersectsObject(M))){M.modelViewMatrix.multiplyMatrices(L.matrixWorldInverse,M.matrixWorld);let G=e.update(M),te=M.material;if(Array.isArray(te)){let O=G.groups;for(let N=0,B=O.length;N<B;N++){let q=O[N],Z=te[q.materialIndex];if(Z&&Z.visible){let re=y(M,Z,P,X);M.onBeforeShadow(i,M,I,L,G,re,q),i.renderBufferDirect(L,null,G,re,M,q),M.onAfterShadow(i,M,I,L,G,re,q)}}}else if(te.visible){let O=y(M,te,P,X);M.onBeforeShadow(i,M,I,L,G,O,null),i.renderBufferDirect(L,null,G,O,M,null),M.onAfterShadow(i,M,I,L,G,O,null)}}let J=M.children;for(let G=0,te=J.length;G<te;G++)S(J[G],I,L,P,X)}function R(M){M.target.removeEventListener("dispose",R);for(let I in a){let L=a[I],P=M.target.uuid;P in L&&(L[P].dispose(),delete L[P])}}this.render=function(M,I,L){if(f.enabled===!1||f.autoUpdate===!1&&f.needsUpdate===!1||M.length===0)return;let P=i.getRenderTarget(),X=i.getActiveCubeFace(),J=i.getActiveMipmapLevel(),G=i.state;G.setBlending(Jn),G.buffers.depth.getReversed()===!0?G.buffers.color.setClear(0,0,0,0):G.buffers.color.setClear(1,1,1,1),G.buffers.depth.setTest(!0),G.setScissorTest(!1);let te=g!==gn&&this.type===gn,O=g===gn&&this.type!==gn;for(let N=0,B=M.length;N<B;N++){let q=M[N],Z=q.shadow;if(Z===void 0){console.warn("THREE.WebGLShadowMap:",q,"has no shadow.");continue}if(Z.autoUpdate===!1&&Z.needsUpdate===!1)continue;r.copy(Z.mapSize);let re=Z.getFrameExtents();if(r.multiply(re),s.copy(Z.mapSize),(r.x>h||r.y>h)&&(r.x>h&&(s.x=Math.floor(h/re.x),r.x=s.x*re.x,Z.mapSize.x=s.x),r.y>h&&(s.y=Math.floor(h/re.y),r.y=s.y*re.y,Z.mapSize.y=s.y)),Z.map===null||te===!0||O===!0){let de=this.type!==gn?{minFilter:hn,magFilter:hn}:{};Z.map!==null&&Z.map.dispose(),Z.map=new dn(r.x,r.y,de),Z.map.texture.name=q.name+".shadowMap",Z.camera.updateProjectionMatrix()}i.setRenderTarget(Z.map),i.clear();let ae=Z.getViewportCount();for(let de=0;de<ae;de++){let Y=Z.getViewport(de);o.set(s.x*Y.x,s.y*Y.y,s.x*Y.z,s.y*Y.w),G.viewport(o),Z.updateMatrices(q,de),n=Z.getFrustum(),S(I,L,Z.camera,q,this.type)}Z.isPointLightShadow!==!0&&this.type===gn&&x(Z,L),Z.needsUpdate=!1}g=this.type,f.needsUpdate=!1,i.setRenderTarget(P,X,J)}}var bf={[Ea]:Aa,[Ca]:Ia,[Ra]:La,[Zr]:Pa,[Aa]:Ea,[Ia]:Ca,[La]:Ra,[Pa]:Zr};function Sf(i,e){let t=new function(){let _=!1,b=new Ke,A=null,w=new Ke(0,0,0,0);return{setMask:function(k){A===k||_||(i.colorMask(k,k,k,k),A=k)},setLocked:function(k){_=k},setClear:function(k,F,z,W,ie){ie===!0&&(k*=W,F*=W,z*=W),b.set(k,F,z,W),w.equals(b)===!1&&(i.clearColor(k,F,z,W),w.copy(b))},reset:function(){_=!1,A=null,w.set(-1,0,0,0)}}},n=new function(){let _=!1,b=!1,A=null,w=null,k=null;return{setReversed:function(F){if(b!==F){let z=e.get("EXT_clip_control");F?z.clipControlEXT(z.LOWER_LEFT_EXT,z.ZERO_TO_ONE_EXT):z.clipControlEXT(z.LOWER_LEFT_EXT,z.NEGATIVE_ONE_TO_ONE_EXT),b=F;let W=k;k=null,this.setClear(W)}},getReversed:function(){return b},setTest:function(F){F?K(i.DEPTH_TEST):$(i.DEPTH_TEST)},setMask:function(F){A===F||_||(i.depthMask(F),A=F)},setFunc:function(F){if(b&&(F=bf[F]),w!==F){switch(F){case Ea:i.depthFunc(i.NEVER);break;case Aa:i.depthFunc(i.ALWAYS);break;case Ca:i.depthFunc(i.LESS);break;case Zr:i.depthFunc(i.LEQUAL);break;case Ra:i.depthFunc(i.EQUAL);break;case Pa:i.depthFunc(i.GEQUAL);break;case Ia:i.depthFunc(i.GREATER);break;case La:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}w=F}},setLocked:function(F){_=F},setClear:function(F){k!==F&&(b&&(F=1-F),i.clearDepth(F),k=F)},reset:function(){_=!1,A=null,w=null,k=null,b=!1}}},r=new function(){let _=!1,b=null,A=null,w=null,k=null,F=null,z=null,W=null,ie=null;return{setTest:function(Q){_||(Q?K(i.STENCIL_TEST):$(i.STENCIL_TEST))},setMask:function(Q){b===Q||_||(i.stencilMask(Q),b=Q)},setFunc:function(Q,he,me){A===Q&&w===he&&k===me||(i.stencilFunc(Q,he,me),A=Q,w=he,k=me)},setOp:function(Q,he,me){F===Q&&z===he&&W===me||(i.stencilOp(Q,he,me),F=Q,z=he,W=me)},setLocked:function(Q){_=Q},setClear:function(Q){ie!==Q&&(i.clearStencil(Q),ie=Q)},reset:function(){_=!1,b=null,A=null,w=null,k=null,F=null,z=null,W=null,ie=null}}},s=new WeakMap,o=new WeakMap,l={},c={},a=new WeakMap,h=[],d=null,u=!1,p=null,m=null,v=null,f=null,g=null,x=null,y=null,S=new Ce(0,0,0),R=0,M=!1,I=null,L=null,P=null,X=null,J=null,G=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),te=!1,O=0,N=i.getParameter(i.VERSION);N.indexOf("WebGL")!==-1?(O=parseFloat(/^WebGL (\d)/.exec(N)[1]),te=O>=1):N.indexOf("OpenGL ES")!==-1&&(O=parseFloat(/^OpenGL ES (\d)/.exec(N)[1]),te=O>=2);let B=null,q={},Z=i.getParameter(i.SCISSOR_BOX),re=i.getParameter(i.VIEWPORT),ae=new Ke().fromArray(Z),de=new Ke().fromArray(re);function Y(_,b,A,w){let k=new Uint8Array(4),F=i.createTexture();i.bindTexture(_,F),i.texParameteri(_,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(_,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let z=0;z<A;z++)_===i.TEXTURE_3D||_===i.TEXTURE_2D_ARRAY?i.texImage3D(b,0,i.RGBA,1,1,w,0,i.RGBA,i.UNSIGNED_BYTE,k):i.texImage2D(b+z,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,k);return F}let H={};function K(_){l[_]!==!0&&(i.enable(_),l[_]=!0)}function $(_){l[_]!==!1&&(i.disable(_),l[_]=!1)}H[i.TEXTURE_2D]=Y(i.TEXTURE_2D,i.TEXTURE_2D,1),H[i.TEXTURE_CUBE_MAP]=Y(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),H[i.TEXTURE_2D_ARRAY]=Y(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),H[i.TEXTURE_3D]=Y(i.TEXTURE_3D,i.TEXTURE_3D,1,1),t.setClear(0,0,0,1),n.setClear(1),r.setClear(0),K(i.DEPTH_TEST),n.setFunc(Zr),C(!1),V(Qo),K(i.CULL_FACE),E(Jn);let le={[er]:i.FUNC_ADD,[ah]:i.FUNC_SUBTRACT,[oh]:i.FUNC_REVERSE_SUBTRACT};le[lh]=i.MIN,le[ch]=i.MAX;let oe={[hh]:i.ZERO,[uh]:i.ONE,[dh]:i.SRC_COLOR,[fh]:i.SRC_ALPHA,[yh]:i.SRC_ALPHA_SATURATE,[_h]:i.DST_COLOR,[gh]:i.DST_ALPHA,[ph]:i.ONE_MINUS_SRC_COLOR,[mh]:i.ONE_MINUS_SRC_ALPHA,[xh]:i.ONE_MINUS_DST_COLOR,[vh]:i.ONE_MINUS_DST_ALPHA,[Mh]:i.CONSTANT_COLOR,[bh]:i.ONE_MINUS_CONSTANT_COLOR,[Sh]:i.CONSTANT_ALPHA,[Th]:i.ONE_MINUS_CONSTANT_ALPHA};function E(_,b,A,w,k,F,z,W,ie,Q){if(_!==Jn){if(u===!1&&(K(i.BLEND),u=!0),_===sh)k=k||b,F=F||A,z=z||w,b===m&&k===g||(i.blendEquationSeparate(le[b],le[k]),m=b,g=k),A===v&&w===f&&F===x&&z===y||(i.blendFuncSeparate(oe[A],oe[w],oe[F],oe[z]),v=A,f=w,x=F,y=z),W.equals(S)!==!1&&ie===R||(i.blendColor(W.r,W.g,W.b,ie),S.copy(W),R=ie),p=_,M=!1;else if(_!==p||Q!==M){if(m===er&&g===er||(i.blendEquation(i.FUNC_ADD),m=er,g=er),Q)switch(_){case vi:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Vt:i.blendFunc(i.ONE,i.ONE);break;case tl:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case nl:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",_)}else switch(_){case vi:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Vt:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case tl:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case nl:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",_)}v=null,f=null,x=null,y=null,S.set(0,0,0),R=0,p=_,M=Q}}else u===!0&&($(i.BLEND),u=!1)}function C(_){I!==_&&(_?i.frontFace(i.CW):i.frontFace(i.CCW),I=_)}function V(_){_!==nh?(K(i.CULL_FACE),_!==L&&(_===Qo?i.cullFace(i.BACK):_===ih?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):$(i.CULL_FACE),L=_}function T(_,b,A){_?(K(i.POLYGON_OFFSET_FILL),X===b&&J===A||(i.polygonOffset(b,A),X=b,J=A)):$(i.POLYGON_OFFSET_FILL)}return{buffers:{color:t,depth:n,stencil:r},enable:K,disable:$,bindFramebuffer:function(_,b){return c[_]!==b&&(i.bindFramebuffer(_,b),c[_]=b,_===i.DRAW_FRAMEBUFFER&&(c[i.FRAMEBUFFER]=b),_===i.FRAMEBUFFER&&(c[i.DRAW_FRAMEBUFFER]=b),!0)},drawBuffers:function(_,b){let A=h,w=!1;if(_){A=a.get(b),A===void 0&&(A=[],a.set(b,A));let k=_.textures;if(A.length!==k.length||A[0]!==i.COLOR_ATTACHMENT0){for(let F=0,z=k.length;F<z;F++)A[F]=i.COLOR_ATTACHMENT0+F;A.length=k.length,w=!0}}else A[0]!==i.BACK&&(A[0]=i.BACK,w=!0);w&&i.drawBuffers(A)},useProgram:function(_){return d!==_&&(i.useProgram(_),d=_,!0)},setBlending:E,setMaterial:function(_,b){_.side===rt?$(i.CULL_FACE):K(i.CULL_FACE);let A=_.side===Pt;b&&(A=!A),C(A),_.blending===vi&&_.transparent===!1?E(Jn):E(_.blending,_.blendEquation,_.blendSrc,_.blendDst,_.blendEquationAlpha,_.blendSrcAlpha,_.blendDstAlpha,_.blendColor,_.blendAlpha,_.premultipliedAlpha),n.setFunc(_.depthFunc),n.setTest(_.depthTest),n.setMask(_.depthWrite),t.setMask(_.colorWrite);let w=_.stencilWrite;r.setTest(w),w&&(r.setMask(_.stencilWriteMask),r.setFunc(_.stencilFunc,_.stencilRef,_.stencilFuncMask),r.setOp(_.stencilFail,_.stencilZFail,_.stencilZPass)),T(_.polygonOffset,_.polygonOffsetFactor,_.polygonOffsetUnits),_.alphaToCoverage===!0?K(i.SAMPLE_ALPHA_TO_COVERAGE):$(i.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:C,setCullFace:V,setLineWidth:function(_){_!==P&&(te&&i.lineWidth(_),P=_)},setPolygonOffset:T,setScissorTest:function(_){_?K(i.SCISSOR_TEST):$(i.SCISSOR_TEST)},activeTexture:function(_){_===void 0&&(_=i.TEXTURE0+G-1),B!==_&&(i.activeTexture(_),B=_)},bindTexture:function(_,b,A){A===void 0&&(A=B===null?i.TEXTURE0+G-1:B);let w=q[A];w===void 0&&(w={type:void 0,texture:void 0},q[A]=w),w.type===_&&w.texture===b||(B!==A&&(i.activeTexture(A),B=A),i.bindTexture(_,b||H[_]),w.type=_,w.texture=b)},unbindTexture:function(){let _=q[B];_!==void 0&&_.type!==void 0&&(i.bindTexture(_.type,null),_.type=void 0,_.texture=void 0)},compressedTexImage2D:function(){try{i.compressedTexImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexImage3D:function(){try{i.compressedTexImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texImage2D:function(){try{i.texImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texImage3D:function(){try{i.texImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},updateUBOMapping:function(_,b){let A=o.get(b);A===void 0&&(A=new WeakMap,o.set(b,A));let w=A.get(_);w===void 0&&(w=i.getUniformBlockIndex(b,_.name),A.set(_,w))},uniformBlockBinding:function(_,b){let A=o.get(b).get(_);s.get(b)!==A&&(i.uniformBlockBinding(b,A,_.__bindingPointIndex),s.set(b,A))},texStorage2D:function(){try{i.texStorage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texStorage3D:function(){try{i.texStorage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texSubImage2D:function(){try{i.texSubImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},texSubImage3D:function(){try{i.texSubImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexSubImage2D:function(){try{i.compressedTexSubImage2D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},compressedTexSubImage3D:function(){try{i.compressedTexSubImage3D(...arguments)}catch(_){console.error("THREE.WebGLState:",_)}},scissor:function(_){ae.equals(_)===!1&&(i.scissor(_.x,_.y,_.z,_.w),ae.copy(_))},viewport:function(_){de.equals(_)===!1&&(i.viewport(_.x,_.y,_.z,_.w),de.copy(_))},reset:function(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),n.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),l={},B=null,q={},c={},a=new WeakMap,h=[],d=null,u=!1,p=null,m=null,v=null,f=null,g=null,x=null,y=null,S=new Ce(0,0,0),R=0,M=!1,I=null,L=null,P=null,X=null,J=null,ae.set(0,0,i.canvas.width,i.canvas.height),de.set(0,0,i.canvas.width,i.canvas.height),t.reset(),n.reset(),r.reset()}}}function Tf(i,e,t,n,r,s,o){let l=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator<"u"&&/OculusBrowser/g.test(navigator.userAgent),a=new ue,h=new WeakMap,d,u=new WeakMap,p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function m(E,C){return p?new OffscreenCanvas(E,C):Er("canvas")}function v(E,C,V){let T=1,_=oe(E);if((_.width>V||_.height>V)&&(T=V/Math.max(_.width,_.height)),T<1){if(typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&E instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&E instanceof ImageBitmap||typeof VideoFrame<"u"&&E instanceof VideoFrame){let b=Math.floor(T*_.width),A=Math.floor(T*_.height);d===void 0&&(d=m(b,A));let w=C?m(b,A):d;return w.width=b,w.height=A,w.getContext("2d").drawImage(E,0,0,b,A),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+_.width+"x"+_.height+") to ("+b+"x"+A+")."),w}return"data"in E&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+_.width+"x"+_.height+")."),E}return E}function f(E){return E.generateMipmaps}function g(E){i.generateMipmap(E)}function x(E){return E.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:E.isWebGL3DRenderTarget?i.TEXTURE_3D:E.isWebGLArrayRenderTarget||E.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function y(E,C,V,T,_=!1){if(E!==null){if(i[E]!==void 0)return i[E];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+E+"'")}let b=C;if(C===i.RED&&(V===i.FLOAT&&(b=i.R32F),V===i.HALF_FLOAT&&(b=i.R16F),V===i.UNSIGNED_BYTE&&(b=i.R8)),C===i.RED_INTEGER&&(V===i.UNSIGNED_BYTE&&(b=i.R8UI),V===i.UNSIGNED_SHORT&&(b=i.R16UI),V===i.UNSIGNED_INT&&(b=i.R32UI),V===i.BYTE&&(b=i.R8I),V===i.SHORT&&(b=i.R16I),V===i.INT&&(b=i.R32I)),C===i.RG&&(V===i.FLOAT&&(b=i.RG32F),V===i.HALF_FLOAT&&(b=i.RG16F),V===i.UNSIGNED_BYTE&&(b=i.RG8)),C===i.RG_INTEGER&&(V===i.UNSIGNED_BYTE&&(b=i.RG8UI),V===i.UNSIGNED_SHORT&&(b=i.RG16UI),V===i.UNSIGNED_INT&&(b=i.RG32UI),V===i.BYTE&&(b=i.RG8I),V===i.SHORT&&(b=i.RG16I),V===i.INT&&(b=i.RG32I)),C===i.RGB_INTEGER&&(V===i.UNSIGNED_BYTE&&(b=i.RGB8UI),V===i.UNSIGNED_SHORT&&(b=i.RGB16UI),V===i.UNSIGNED_INT&&(b=i.RGB32UI),V===i.BYTE&&(b=i.RGB8I),V===i.SHORT&&(b=i.RGB16I),V===i.INT&&(b=i.RGB32I)),C===i.RGBA_INTEGER&&(V===i.UNSIGNED_BYTE&&(b=i.RGBA8UI),V===i.UNSIGNED_SHORT&&(b=i.RGBA16UI),V===i.UNSIGNED_INT&&(b=i.RGBA32UI),V===i.BYTE&&(b=i.RGBA8I),V===i.SHORT&&(b=i.RGBA16I),V===i.INT&&(b=i.RGBA32I)),C===i.RGB&&(V===i.UNSIGNED_INT_5_9_9_9_REV&&(b=i.RGB9_E5),V===i.UNSIGNED_INT_10F_11F_11F_REV&&(b=i.R11F_G11F_B10F)),C===i.RGBA){let A=_?Tr:Xe.getTransfer(T);V===i.FLOAT&&(b=i.RGBA32F),V===i.HALF_FLOAT&&(b=i.RGBA16F),V===i.UNSIGNED_BYTE&&(b=A===Ye?i.SRGB8_ALPHA8:i.RGBA8),V===i.UNSIGNED_SHORT_4_4_4_4&&(b=i.RGBA4),V===i.UNSIGNED_SHORT_5_5_5_1&&(b=i.RGB5_A1)}return b!==i.R16F&&b!==i.R32F&&b!==i.RG16F&&b!==i.RG32F&&b!==i.RGBA16F&&b!==i.RGBA32F||e.get("EXT_color_buffer_float"),b}function S(E,C){let V;return E?C===null||C===yi||C===rr?V=i.DEPTH24_STENCIL8:C===_n?V=i.DEPTH32F_STENCIL8:C===nr&&(V=i.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):C===null||C===yi||C===rr?V=i.DEPTH_COMPONENT24:C===_n?V=i.DEPTH_COMPONENT32F:C===nr&&(V=i.DEPTH_COMPONENT16),V}function R(E,C){return f(E)===!0||E.isFramebufferTexture&&E.minFilter!==hn&&E.minFilter!==un?Math.log2(Math.max(C.width,C.height))+1:E.mipmaps!==void 0&&E.mipmaps.length>0?E.mipmaps.length:E.isCompressedTexture&&Array.isArray(E.image)?C.mipmaps.length:1}function M(E){let C=E.target;C.removeEventListener("dispose",M),(function(V){let T=n.get(V);if(T.__webglInit===void 0)return;let _=V.source,b=u.get(_);if(b){let A=b[T.__cacheKey];A.usedTimes--,A.usedTimes===0&&L(V),Object.keys(b).length===0&&u.delete(_)}n.remove(V)})(C),C.isVideoTexture&&h.delete(C)}function I(E){let C=E.target;C.removeEventListener("dispose",I),(function(V){let T=n.get(V);if(V.depthTexture&&(V.depthTexture.dispose(),n.remove(V.depthTexture)),V.isWebGLCubeRenderTarget)for(let b=0;b<6;b++){if(Array.isArray(T.__webglFramebuffer[b]))for(let A=0;A<T.__webglFramebuffer[b].length;A++)i.deleteFramebuffer(T.__webglFramebuffer[b][A]);else i.deleteFramebuffer(T.__webglFramebuffer[b]);T.__webglDepthbuffer&&i.deleteRenderbuffer(T.__webglDepthbuffer[b])}else{if(Array.isArray(T.__webglFramebuffer))for(let b=0;b<T.__webglFramebuffer.length;b++)i.deleteFramebuffer(T.__webglFramebuffer[b]);else i.deleteFramebuffer(T.__webglFramebuffer);if(T.__webglDepthbuffer&&i.deleteRenderbuffer(T.__webglDepthbuffer),T.__webglMultisampledFramebuffer&&i.deleteFramebuffer(T.__webglMultisampledFramebuffer),T.__webglColorRenderbuffer)for(let b=0;b<T.__webglColorRenderbuffer.length;b++)T.__webglColorRenderbuffer[b]&&i.deleteRenderbuffer(T.__webglColorRenderbuffer[b]);T.__webglDepthRenderbuffer&&i.deleteRenderbuffer(T.__webglDepthRenderbuffer)}let _=V.textures;for(let b=0,A=_.length;b<A;b++){let w=n.get(_[b]);w.__webglTexture&&(i.deleteTexture(w.__webglTexture),o.memory.textures--),n.remove(_[b])}n.remove(V)})(C)}function L(E){let C=n.get(E);i.deleteTexture(C.__webglTexture);let V=E.source;delete u.get(V)[C.__cacheKey],o.memory.textures--}let P=0;function X(E,C){let V=n.get(E);if(E.isVideoTexture&&(function(T){let _=o.render.frame;h.get(T)!==_&&(h.set(T,_),T.update())})(E),E.isRenderTargetTexture===!1&&E.isExternalTexture!==!0&&E.version>0&&V.__version!==E.version){let T=E.image;if(T===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else{if(T.complete!==!1)return void q(V,E,C);console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete")}}else E.isExternalTexture&&(V.__webglTexture=E.sourceTexture?E.sourceTexture:null);t.bindTexture(i.TEXTURE_2D,V.__webglTexture,i.TEXTURE0+C)}let J={[zs]:i.REPEAT,[Vi]:i.CLAMP_TO_EDGE,[ks]:i.MIRRORED_REPEAT},G={[hn]:i.NEAREST,[Nh]:i.NEAREST_MIPMAP_NEAREST,[Kr]:i.NEAREST_MIPMAP_LINEAR,[un]:i.LINEAR,[Na]:i.LINEAR_MIPMAP_NEAREST,[xi]:i.LINEAR_MIPMAP_LINEAR},te={[Vh]:i.NEVER,[Yh]:i.ALWAYS,[Hh]:i.LESS,[zl]:i.LEQUAL,[Wh]:i.EQUAL,[qh]:i.GEQUAL,[jh]:i.GREATER,[Xh]:i.NOTEQUAL};function O(E,C){if(C.type!==_n||e.has("OES_texture_float_linear")!==!1||C.magFilter!==un&&C.magFilter!==Na&&C.magFilter!==Kr&&C.magFilter!==xi&&C.minFilter!==un&&C.minFilter!==Na&&C.minFilter!==Kr&&C.minFilter!==xi||console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(E,i.TEXTURE_WRAP_S,J[C.wrapS]),i.texParameteri(E,i.TEXTURE_WRAP_T,J[C.wrapT]),E!==i.TEXTURE_3D&&E!==i.TEXTURE_2D_ARRAY||i.texParameteri(E,i.TEXTURE_WRAP_R,J[C.wrapR]),i.texParameteri(E,i.TEXTURE_MAG_FILTER,G[C.magFilter]),i.texParameteri(E,i.TEXTURE_MIN_FILTER,G[C.minFilter]),C.compareFunction&&(i.texParameteri(E,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(E,i.TEXTURE_COMPARE_FUNC,te[C.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(C.magFilter===hn||C.minFilter!==Kr&&C.minFilter!==xi||C.type===_n&&e.has("OES_texture_float_linear")===!1)return;if(C.anisotropy>1||n.get(C).__currentAnisotropy){let V=e.get("EXT_texture_filter_anisotropic");i.texParameterf(E,V.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(C.anisotropy,r.getMaxAnisotropy())),n.get(C).__currentAnisotropy=C.anisotropy}}}function N(E,C){let V=!1;E.__webglInit===void 0&&(E.__webglInit=!0,C.addEventListener("dispose",M));let T=C.source,_=u.get(T);_===void 0&&(_={},u.set(T,_));let b=(function(A){let w=[];return w.push(A.wrapS),w.push(A.wrapT),w.push(A.wrapR||0),w.push(A.magFilter),w.push(A.minFilter),w.push(A.anisotropy),w.push(A.internalFormat),w.push(A.format),w.push(A.type),w.push(A.generateMipmaps),w.push(A.premultiplyAlpha),w.push(A.flipY),w.push(A.unpackAlignment),w.push(A.colorSpace),w.join()})(C);if(b!==E.__cacheKey){_[b]===void 0&&(_[b]={texture:i.createTexture(),usedTimes:0},o.memory.textures++,V=!0),_[b].usedTimes++;let A=_[E.__cacheKey];A!==void 0&&(_[E.__cacheKey].usedTimes--,A.usedTimes===0&&L(C)),E.__cacheKey=b,E.__webglTexture=_[b].texture}return V}function B(E,C,V){return Math.floor(Math.floor(E/V)/C)}function q(E,C,V){let T=i.TEXTURE_2D;(C.isDataArrayTexture||C.isCompressedArrayTexture)&&(T=i.TEXTURE_2D_ARRAY),C.isData3DTexture&&(T=i.TEXTURE_3D);let _=N(E,C),b=C.source;t.bindTexture(T,E.__webglTexture,i.TEXTURE0+V);let A=n.get(b);if(b.version!==A.__version||_===!0){t.activeTexture(i.TEXTURE0+V);let w=Xe.getPrimaries(Xe.workingColorSpace),k=C.colorSpace===Mi?null:Xe.getPrimaries(C.colorSpace),F=C.colorSpace===Mi||w===k?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,C.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,C.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,C.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,F);let z=v(C.image,!1,r.maxTextureSize);z=le(C,z);let W=s.convert(C.format,C.colorSpace),ie=s.convert(C.type),Q,he=y(C.internalFormat,W,ie,C.colorSpace,C.isVideoTexture);O(T,C);let me=C.mipmaps,ge=C.isVideoTexture!==!0,_e=A.__version===void 0||_===!0,Ee=b.dataReady,Te=R(C,z);if(C.isDepthTexture)he=S(C.format===Qr,C.type),_e&&(ge?t.texStorage2D(i.TEXTURE_2D,1,he,z.width,z.height):t.texImage2D(i.TEXTURE_2D,0,he,z.width,z.height,0,W,ie,null));else if(C.isDataTexture)if(me.length>0){ge&&_e&&t.texStorage2D(i.TEXTURE_2D,Te,he,me[0].width,me[0].height);for(let fe=0,Me=me.length;fe<Me;fe++)Q=me[fe],ge?Ee&&t.texSubImage2D(i.TEXTURE_2D,fe,0,0,Q.width,Q.height,W,ie,Q.data):t.texImage2D(i.TEXTURE_2D,fe,he,Q.width,Q.height,0,W,ie,Q.data);C.generateMipmaps=!1}else ge?(_e&&t.texStorage2D(i.TEXTURE_2D,Te,he,z.width,z.height),Ee&&(function(fe,Me,we,Ze){let xe=fe.updateRanges;if(xe.length===0)t.texSubImage2D(i.TEXTURE_2D,0,0,0,Me.width,Me.height,we,Ze,Me.data);else{xe.sort((j,ft)=>j.start-ft.start);let Ve=0;for(let j=1;j<xe.length;j++){let ft=xe[Ve],Mt=xe[j],et=ft.start+ft.count,ti=B(Mt.start,Me.width,4),ni=B(ft.start,Me.width,4);Mt.start<=et+1&&ti===ni&&B(Mt.start+Mt.count-1,Me.width,4)===ti?ft.count=Math.max(ft.count,Mt.start+Mt.count-ft.start):(++Ve,xe[Ve]=Mt)}xe.length=Ve+1;let Be=i.getParameter(i.UNPACK_ROW_LENGTH),qt=i.getParameter(i.UNPACK_SKIP_PIXELS),bn=i.getParameter(i.UNPACK_SKIP_ROWS);i.pixelStorei(i.UNPACK_ROW_LENGTH,Me.width);for(let j=0,ft=xe.length;j<ft;j++){let Mt=xe[j],et=Math.floor(Mt.start/4),ti=Math.ceil(Mt.count/4),ni=et%Me.width,pr=Math.floor(et/Me.width),os=ti;i.pixelStorei(i.UNPACK_SKIP_PIXELS,ni),i.pixelStorei(i.UNPACK_SKIP_ROWS,pr),t.texSubImage2D(i.TEXTURE_2D,0,ni,pr,os,1,we,Ze,Me.data)}fe.clearUpdateRanges(),i.pixelStorei(i.UNPACK_ROW_LENGTH,Be),i.pixelStorei(i.UNPACK_SKIP_PIXELS,qt),i.pixelStorei(i.UNPACK_SKIP_ROWS,bn)}})(C,z,W,ie)):t.texImage2D(i.TEXTURE_2D,0,he,z.width,z.height,0,W,ie,z.data);else if(C.isCompressedTexture)if(C.isCompressedArrayTexture){ge&&_e&&t.texStorage3D(i.TEXTURE_2D_ARRAY,Te,he,me[0].width,me[0].height,z.depth);for(let fe=0,Me=me.length;fe<Me;fe++)if(Q=me[fe],C.format!==tn)if(W!==null)if(ge){if(Ee)if(C.layerUpdates.size>0){let we=jl(Q.width,Q.height,C.format,C.type);for(let Ze of C.layerUpdates){let xe=Q.data.subarray(Ze*we/Q.data.BYTES_PER_ELEMENT,(Ze+1)*we/Q.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,fe,0,0,Ze,Q.width,Q.height,1,W,xe)}C.clearLayerUpdates()}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,fe,0,0,0,Q.width,Q.height,z.depth,W,Q.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,fe,he,Q.width,Q.height,z.depth,0,Q.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ge?Ee&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,fe,0,0,0,Q.width,Q.height,z.depth,W,ie,Q.data):t.texImage3D(i.TEXTURE_2D_ARRAY,fe,he,Q.width,Q.height,z.depth,0,W,ie,Q.data)}else{ge&&_e&&t.texStorage2D(i.TEXTURE_2D,Te,he,me[0].width,me[0].height);for(let fe=0,Me=me.length;fe<Me;fe++)Q=me[fe],C.format!==tn?W!==null?ge?Ee&&t.compressedTexSubImage2D(i.TEXTURE_2D,fe,0,0,Q.width,Q.height,W,Q.data):t.compressedTexImage2D(i.TEXTURE_2D,fe,he,Q.width,Q.height,0,Q.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ge?Ee&&t.texSubImage2D(i.TEXTURE_2D,fe,0,0,Q.width,Q.height,W,ie,Q.data):t.texImage2D(i.TEXTURE_2D,fe,he,Q.width,Q.height,0,W,ie,Q.data)}else if(C.isDataArrayTexture)if(ge){if(_e&&t.texStorage3D(i.TEXTURE_2D_ARRAY,Te,he,z.width,z.height,z.depth),Ee)if(C.layerUpdates.size>0){let fe=jl(z.width,z.height,C.format,C.type);for(let Me of C.layerUpdates){let we=z.data.subarray(Me*fe/z.data.BYTES_PER_ELEMENT,(Me+1)*fe/z.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,Me,z.width,z.height,1,W,ie,we)}C.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,z.width,z.height,z.depth,W,ie,z.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,he,z.width,z.height,z.depth,0,W,ie,z.data);else if(C.isData3DTexture)ge?(_e&&t.texStorage3D(i.TEXTURE_3D,Te,he,z.width,z.height,z.depth),Ee&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,z.width,z.height,z.depth,W,ie,z.data)):t.texImage3D(i.TEXTURE_3D,0,he,z.width,z.height,z.depth,0,W,ie,z.data);else if(C.isFramebufferTexture){if(_e)if(ge)t.texStorage2D(i.TEXTURE_2D,Te,he,z.width,z.height);else{let fe=z.width,Me=z.height;for(let we=0;we<Te;we++)t.texImage2D(i.TEXTURE_2D,we,he,fe,Me,0,W,ie,null),fe>>=1,Me>>=1}}else if(me.length>0){if(ge&&_e){let fe=oe(me[0]);t.texStorage2D(i.TEXTURE_2D,Te,he,fe.width,fe.height)}for(let fe=0,Me=me.length;fe<Me;fe++)Q=me[fe],ge?Ee&&t.texSubImage2D(i.TEXTURE_2D,fe,0,0,W,ie,Q):t.texImage2D(i.TEXTURE_2D,fe,he,W,ie,Q);C.generateMipmaps=!1}else if(ge){if(_e){let fe=oe(z);t.texStorage2D(i.TEXTURE_2D,Te,he,fe.width,fe.height)}Ee&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,W,ie,z)}else t.texImage2D(i.TEXTURE_2D,0,he,W,ie,z);f(C)&&g(T),A.__version=b.version,C.onUpdate&&C.onUpdate(C)}E.__version=C.version}function Z(E,C,V,T,_,b){let A=s.convert(V.format,V.colorSpace),w=s.convert(V.type),k=y(V.internalFormat,A,w,V.colorSpace),F=n.get(C),z=n.get(V);if(z.__renderTarget=C,!F.__hasExternalTextures){let W=Math.max(1,C.width>>b),ie=Math.max(1,C.height>>b);_===i.TEXTURE_3D||_===i.TEXTURE_2D_ARRAY?t.texImage3D(_,b,k,W,ie,C.depth,0,A,w,null):t.texImage2D(_,b,k,W,ie,0,A,w,null)}t.bindFramebuffer(i.FRAMEBUFFER,E),$(C)?l.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,T,_,z.__webglTexture,0,K(C)):(_===i.TEXTURE_2D||_>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&_<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,T,_,z.__webglTexture,b),t.bindFramebuffer(i.FRAMEBUFFER,null)}function re(E,C,V){if(i.bindRenderbuffer(i.RENDERBUFFER,E),C.depthBuffer){let T=C.depthTexture,_=T&&T.isDepthTexture?T.type:null,b=S(C.stencilBuffer,_),A=C.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,w=K(C);$(C)?l.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,w,b,C.width,C.height):V?i.renderbufferStorageMultisample(i.RENDERBUFFER,w,b,C.width,C.height):i.renderbufferStorage(i.RENDERBUFFER,b,C.width,C.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,A,i.RENDERBUFFER,E)}else{let T=C.textures;for(let _=0;_<T.length;_++){let b=T[_],A=s.convert(b.format,b.colorSpace),w=s.convert(b.type),k=y(b.internalFormat,A,w,b.colorSpace),F=K(C);V&&$(C)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,F,k,C.width,C.height):$(C)?l.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,F,k,C.width,C.height):i.renderbufferStorage(i.RENDERBUFFER,k,C.width,C.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function ae(E,C){if(C&&C.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(i.FRAMEBUFFER,E),!C.depthTexture||!C.depthTexture.isDepthTexture)throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let V=n.get(C.depthTexture);V.__renderTarget=C,V.__webglTexture&&C.depthTexture.image.width===C.width&&C.depthTexture.image.height===C.height||(C.depthTexture.image.width=C.width,C.depthTexture.image.height=C.height,C.depthTexture.needsUpdate=!0),X(C.depthTexture,0);let T=V.__webglTexture,_=K(C);if(C.depthTexture.format===$r)$(C)?l.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,T,0,_):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,T,0);else{if(C.depthTexture.format!==Qr)throw new Error("Unknown depthTexture format");$(C)?l.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,T,0,_):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,T,0)}}function de(E){let C=n.get(E),V=E.isWebGLCubeRenderTarget===!0;if(C.__boundDepthTexture!==E.depthTexture){let T=E.depthTexture;if(C.__depthDisposeCallback&&C.__depthDisposeCallback(),T){let _=()=>{delete C.__boundDepthTexture,delete C.__depthDisposeCallback,T.removeEventListener("dispose",_)};T.addEventListener("dispose",_),C.__depthDisposeCallback=_}C.__boundDepthTexture=T}if(E.depthTexture&&!C.__autoAllocateDepthBuffer){if(V)throw new Error("target.depthTexture not supported in Cube render targets");let T=E.texture.mipmaps;T&&T.length>0?ae(C.__webglFramebuffer[0],E):ae(C.__webglFramebuffer,E)}else if(V){C.__webglDepthbuffer=[];for(let T=0;T<6;T++)if(t.bindFramebuffer(i.FRAMEBUFFER,C.__webglFramebuffer[T]),C.__webglDepthbuffer[T]===void 0)C.__webglDepthbuffer[T]=i.createRenderbuffer(),re(C.__webglDepthbuffer[T],E,!1);else{let _=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,b=C.__webglDepthbuffer[T];i.bindRenderbuffer(i.RENDERBUFFER,b),i.framebufferRenderbuffer(i.FRAMEBUFFER,_,i.RENDERBUFFER,b)}}else{let T=E.texture.mipmaps;if(T&&T.length>0?t.bindFramebuffer(i.FRAMEBUFFER,C.__webglFramebuffer[0]):t.bindFramebuffer(i.FRAMEBUFFER,C.__webglFramebuffer),C.__webglDepthbuffer===void 0)C.__webglDepthbuffer=i.createRenderbuffer(),re(C.__webglDepthbuffer,E,!1);else{let _=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,b=C.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,b),i.framebufferRenderbuffer(i.FRAMEBUFFER,_,i.RENDERBUFFER,b)}}t.bindFramebuffer(i.FRAMEBUFFER,null)}let Y=[],H=[];function K(E){return Math.min(r.maxSamples,E.samples)}function $(E){let C=n.get(E);return E.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&C.__useRenderToTexture!==!1}function le(E,C){let V=E.colorSpace,T=E.format,_=E.type;return E.isCompressedTexture===!0||E.isVideoTexture===!0||V!==hi&&V!==Mi&&(Xe.getTransfer(V)===Ye?T===tn&&_===vn||console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",V)),C}function oe(E){return typeof HTMLImageElement<"u"&&E instanceof HTMLImageElement?(a.width=E.naturalWidth||E.width,a.height=E.naturalHeight||E.height):typeof VideoFrame<"u"&&E instanceof VideoFrame?(a.width=E.displayWidth,a.height=E.displayHeight):(a.width=E.width,a.height=E.height),a}this.allocateTextureUnit=function(){let E=P;return E>=r.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+E+" texture units while this GPU supports only "+r.maxTextures),P+=1,E},this.resetTextureUnits=function(){P=0},this.setTexture2D=X,this.setTexture2DArray=function(E,C){let V=n.get(E);E.isRenderTargetTexture===!1&&E.version>0&&V.__version!==E.version?q(V,E,C):t.bindTexture(i.TEXTURE_2D_ARRAY,V.__webglTexture,i.TEXTURE0+C)},this.setTexture3D=function(E,C){let V=n.get(E);E.isRenderTargetTexture===!1&&E.version>0&&V.__version!==E.version?q(V,E,C):t.bindTexture(i.TEXTURE_3D,V.__webglTexture,i.TEXTURE0+C)},this.setTextureCube=function(E,C){let V=n.get(E);E.version>0&&V.__version!==E.version?(function(T,_,b){if(_.image.length!==6)return;let A=N(T,_),w=_.source;t.bindTexture(i.TEXTURE_CUBE_MAP,T.__webglTexture,i.TEXTURE0+b);let k=n.get(w);if(w.version!==k.__version||A===!0){t.activeTexture(i.TEXTURE0+b);let F=Xe.getPrimaries(Xe.workingColorSpace),z=_.colorSpace===Mi?null:Xe.getPrimaries(_.colorSpace),W=_.colorSpace===Mi||F===z?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,_.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,_.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,W);let ie=_.isCompressedTexture||_.image[0].isCompressedTexture,Q=_.image[0]&&_.image[0].isDataTexture,he=[];for(let xe=0;xe<6;xe++)he[xe]=ie||Q?Q?_.image[xe].image:_.image[xe]:v(_.image[xe],!0,r.maxCubemapSize),he[xe]=le(_,he[xe]);let me=he[0],ge=s.convert(_.format,_.colorSpace),_e=s.convert(_.type),Ee=y(_.internalFormat,ge,_e,_.colorSpace),Te=_.isVideoTexture!==!0,fe=k.__version===void 0||A===!0,Me=w.dataReady,we,Ze=R(_,me);if(O(i.TEXTURE_CUBE_MAP,_),ie){Te&&fe&&t.texStorage2D(i.TEXTURE_CUBE_MAP,Ze,Ee,me.width,me.height);for(let xe=0;xe<6;xe++){we=he[xe].mipmaps;for(let Ve=0;Ve<we.length;Ve++){let Be=we[Ve];_.format!==tn?ge!==null?Te?Me&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve,0,0,Be.width,Be.height,ge,Be.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve,Ee,Be.width,Be.height,0,Be.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Te?Me&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve,0,0,Be.width,Be.height,ge,_e,Be.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve,Ee,Be.width,Be.height,0,ge,_e,Be.data)}}}else{if(we=_.mipmaps,Te&&fe){we.length>0&&Ze++;let xe=oe(he[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,Ze,Ee,xe.width,xe.height)}for(let xe=0;xe<6;xe++)if(Q){Te?Me&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,0,0,0,he[xe].width,he[xe].height,ge,_e,he[xe].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,0,Ee,he[xe].width,he[xe].height,0,ge,_e,he[xe].data);for(let Ve=0;Ve<we.length;Ve++){let Be=we[Ve].image[xe].image;Te?Me&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve+1,0,0,Be.width,Be.height,ge,_e,Be.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve+1,Ee,Be.width,Be.height,0,ge,_e,Be.data)}}else{Te?Me&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,0,0,0,ge,_e,he[xe]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,0,Ee,ge,_e,he[xe]);for(let Ve=0;Ve<we.length;Ve++){let Be=we[Ve];Te?Me&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve+1,0,0,ge,_e,Be.image[xe]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+xe,Ve+1,Ee,ge,_e,Be.image[xe])}}}f(_)&&g(i.TEXTURE_CUBE_MAP),k.__version=w.version,_.onUpdate&&_.onUpdate(_)}T.__version=_.version})(V,E,C):t.bindTexture(i.TEXTURE_CUBE_MAP,V.__webglTexture,i.TEXTURE0+C)},this.rebindTextures=function(E,C,V){let T=n.get(E);C!==void 0&&Z(T.__webglFramebuffer,E,E.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),V!==void 0&&de(E)},this.setupRenderTarget=function(E){let C=E.texture,V=n.get(E),T=n.get(C);E.addEventListener("dispose",I);let _=E.textures,b=E.isWebGLCubeRenderTarget===!0,A=_.length>1;if(A||(T.__webglTexture===void 0&&(T.__webglTexture=i.createTexture()),T.__version=C.version,o.memory.textures++),b){V.__webglFramebuffer=[];for(let w=0;w<6;w++)if(C.mipmaps&&C.mipmaps.length>0){V.__webglFramebuffer[w]=[];for(let k=0;k<C.mipmaps.length;k++)V.__webglFramebuffer[w][k]=i.createFramebuffer()}else V.__webglFramebuffer[w]=i.createFramebuffer()}else{if(C.mipmaps&&C.mipmaps.length>0){V.__webglFramebuffer=[];for(let w=0;w<C.mipmaps.length;w++)V.__webglFramebuffer[w]=i.createFramebuffer()}else V.__webglFramebuffer=i.createFramebuffer();if(A)for(let w=0,k=_.length;w<k;w++){let F=n.get(_[w]);F.__webglTexture===void 0&&(F.__webglTexture=i.createTexture(),o.memory.textures++)}if(E.samples>0&&$(E)===!1){V.__webglMultisampledFramebuffer=i.createFramebuffer(),V.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,V.__webglMultisampledFramebuffer);for(let w=0;w<_.length;w++){let k=_[w];V.__webglColorRenderbuffer[w]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,V.__webglColorRenderbuffer[w]);let F=s.convert(k.format,k.colorSpace),z=s.convert(k.type),W=y(k.internalFormat,F,z,k.colorSpace,E.isXRRenderTarget===!0),ie=K(E);i.renderbufferStorageMultisample(i.RENDERBUFFER,ie,W,E.width,E.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+w,i.RENDERBUFFER,V.__webglColorRenderbuffer[w])}i.bindRenderbuffer(i.RENDERBUFFER,null),E.depthBuffer&&(V.__webglDepthRenderbuffer=i.createRenderbuffer(),re(V.__webglDepthRenderbuffer,E,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(b){t.bindTexture(i.TEXTURE_CUBE_MAP,T.__webglTexture),O(i.TEXTURE_CUBE_MAP,C);for(let w=0;w<6;w++)if(C.mipmaps&&C.mipmaps.length>0)for(let k=0;k<C.mipmaps.length;k++)Z(V.__webglFramebuffer[w][k],E,C,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+w,k);else Z(V.__webglFramebuffer[w],E,C,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+w,0);f(C)&&g(i.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(A){for(let w=0,k=_.length;w<k;w++){let F=_[w],z=n.get(F),W=i.TEXTURE_2D;(E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)&&(W=E.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(W,z.__webglTexture),O(W,F),Z(V.__webglFramebuffer,E,F,i.COLOR_ATTACHMENT0+w,W,0),f(F)&&g(W)}t.unbindTexture()}else{let w=i.TEXTURE_2D;if((E.isWebGL3DRenderTarget||E.isWebGLArrayRenderTarget)&&(w=E.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(w,T.__webglTexture),O(w,C),C.mipmaps&&C.mipmaps.length>0)for(let k=0;k<C.mipmaps.length;k++)Z(V.__webglFramebuffer[k],E,C,i.COLOR_ATTACHMENT0,w,k);else Z(V.__webglFramebuffer,E,C,i.COLOR_ATTACHMENT0,w,0);f(C)&&g(w),t.unbindTexture()}E.depthBuffer&&de(E)},this.updateRenderTargetMipmap=function(E){let C=E.textures;for(let V=0,T=C.length;V<T;V++){let _=C[V];if(f(_)){let b=x(E),A=n.get(_).__webglTexture;t.bindTexture(b,A),g(b),t.unbindTexture()}}},this.updateMultisampleRenderTarget=function(E){if(E.samples>0){if($(E)===!1){let C=E.textures,V=E.width,T=E.height,_=i.COLOR_BUFFER_BIT,b=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,A=n.get(E),w=C.length>1;if(w)for(let F=0;F<C.length;F++)t.bindFramebuffer(i.FRAMEBUFFER,A.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+F,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+F,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,A.__webglMultisampledFramebuffer);let k=E.texture.mipmaps;k&&k.length>0?t.bindFramebuffer(i.DRAW_FRAMEBUFFER,A.__webglFramebuffer[0]):t.bindFramebuffer(i.DRAW_FRAMEBUFFER,A.__webglFramebuffer);for(let F=0;F<C.length;F++){if(E.resolveDepthBuffer&&(E.depthBuffer&&(_|=i.DEPTH_BUFFER_BIT),E.stencilBuffer&&E.resolveStencilBuffer&&(_|=i.STENCIL_BUFFER_BIT)),w){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,A.__webglColorRenderbuffer[F]);let z=n.get(C[F]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,z,0)}i.blitFramebuffer(0,0,V,T,0,0,V,T,_,i.NEAREST),c===!0&&(Y.length=0,H.length=0,Y.push(i.COLOR_ATTACHMENT0+F),E.depthBuffer&&E.resolveDepthBuffer===!1&&(Y.push(b),H.push(b),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,H)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,Y))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),w)for(let F=0;F<C.length;F++){t.bindFramebuffer(i.FRAMEBUFFER,A.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+F,i.RENDERBUFFER,A.__webglColorRenderbuffer[F]);let z=n.get(C[F]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+F,i.TEXTURE_2D,z,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,A.__webglMultisampledFramebuffer)}else if(E.depthBuffer&&E.resolveDepthBuffer===!1&&c){let C=E.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[C])}}},this.setupDepthRenderbuffer=de,this.setupFrameBufferTexture=Z,this.useMultisampledRTT=$}function wf(i,e){return{convert:function(t,n=Mi){let r,s=Xe.getTransfer(n);if(t===vn)return i.UNSIGNED_BYTE;if(t===Oa)return i.UNSIGNED_SHORT_4_4_4_4;if(t===Ba)return i.UNSIGNED_SHORT_5_5_5_1;if(t===al)return i.UNSIGNED_INT_5_9_9_9_REV;if(t===ol)return i.UNSIGNED_INT_10F_11F_11F_REV;if(t===rl)return i.BYTE;if(t===sl)return i.SHORT;if(t===nr)return i.UNSIGNED_SHORT;if(t===Fa)return i.INT;if(t===yi)return i.UNSIGNED_INT;if(t===_n)return i.FLOAT;if(t===ir)return i.HALF_FLOAT;if(t===Fh)return i.ALPHA;if(t===Oh)return i.RGB;if(t===tn)return i.RGBA;if(t===$r)return i.DEPTH_COMPONENT;if(t===Qr)return i.DEPTH_STENCIL;if(t===ll)return i.RED;if(t===za)return i.RED_INTEGER;if(t===Bh)return i.RG;if(t===cl)return i.RG_INTEGER;if(t===hl)return i.RGBA_INTEGER;if(t===ka||t===Ga||t===Va||t===Ha)if(s===Ye){if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r===null)return null;if(t===ka)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(t===Ga)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(t===Va)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(t===Ha)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else{if(r=e.get("WEBGL_compressed_texture_s3tc"),r===null)return null;if(t===ka)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(t===Ga)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(t===Va)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(t===Ha)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}if(t===ul||t===dl||t===pl||t===fl){if(r=e.get("WEBGL_compressed_texture_pvrtc"),r===null)return null;if(t===ul)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(t===dl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(t===pl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(t===fl)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}if(t===ml||t===gl||t===vl){if(r=e.get("WEBGL_compressed_texture_etc"),r===null)return null;if(t===ml||t===gl)return s===Ye?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(t===vl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}if(t===_l||t===xl||t===yl||t===Ml||t===bl||t===Sl||t===Tl||t===wl||t===El||t===Al||t===Cl||t===Rl||t===Pl||t===Il){if(r=e.get("WEBGL_compressed_texture_astc"),r===null)return null;if(t===_l)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(t===xl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(t===yl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(t===Ml)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(t===bl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(t===Sl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(t===Tl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(t===wl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(t===El)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(t===Al)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(t===Cl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(t===Rl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(t===Pl)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(t===Il)return s===Ye?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}if(t===Ll||t===Dl||t===Ul){if(r=e.get("EXT_texture_compression_bptc"),r===null)return null;if(t===Ll)return s===Ye?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(t===Dl)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(t===Ul)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}if(t===Nl||t===Fl||t===Ol||t===Bl){if(r=e.get("EXT_texture_compression_rgtc"),r===null)return null;if(t===Nl)return r.COMPRESSED_RED_RGTC1_EXT;if(t===Fl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(t===Ol)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(t===Bl)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}return t===rr?i.UNSIGNED_INT_24_8:i[t]!==void 0?i[t]:null}}}var rc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Ur(e.texture);e.depthNear===t.depthNear&&e.depthFar===t.depthFar||(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new gt({vertexShader:`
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

}`,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new qe(new ht(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},sc=class extends Ln{constructor(e,t){super();let n=this,r=null,s=1,o=null,l="local-floor",c=1,a=null,h=null,d=null,u=null,p=null,m=null,v=typeof XRWebGLBinding<"u",f=new rc,g={},x=t.getContextAttributes(),y=null,S=null,R=[],M=[],I=new ue,L=null,P=new Tt;P.viewport=new Ke;let X=new Tt;X.viewport=new Ke;let J=[P,X],G=new wa,te=null,O=null;function N(H){let K=M.indexOf(H.inputSource);if(K===-1)return;let $=R[K];$!==void 0&&($.update(H.inputSource,H.frame,a||o),$.dispatchEvent({type:H.type,data:H.inputSource}))}function B(){r.removeEventListener("select",N),r.removeEventListener("selectstart",N),r.removeEventListener("selectend",N),r.removeEventListener("squeeze",N),r.removeEventListener("squeezestart",N),r.removeEventListener("squeezeend",N),r.removeEventListener("end",B),r.removeEventListener("inputsourceschange",q);for(let H=0;H<R.length;H++){let K=M[H];K!==null&&(M[H]=null,R[H].disconnect(K))}te=null,O=null,f.reset();for(let H in g)delete g[H];e.setRenderTarget(y),p=null,u=null,d=null,r=null,S=null,Y.stop(),n.isPresenting=!1,e.setPixelRatio(L),e.setSize(I.width,I.height,!1),n.dispatchEvent({type:"sessionend"})}function q(H){for(let K=0;K<H.removed.length;K++){let $=H.removed[K],le=M.indexOf($);le>=0&&(M[le]=null,R[le].disconnect($))}for(let K=0;K<H.added.length;K++){let $=H.added[K],le=M.indexOf($);if(le===-1){for(let E=0;E<R.length;E++){if(E>=M.length){M.push($),le=E;break}if(M[E]===null){M[E]=$,le=E;break}}if(le===-1)break}let oe=R[le];oe&&oe.connect($)}}this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(H){let K=R[H];return K===void 0&&(K=new qi,R[H]=K),K.getTargetRaySpace()},this.getControllerGrip=function(H){let K=R[H];return K===void 0&&(K=new qi,R[H]=K),K.getGripSpace()},this.getHand=function(H){let K=R[H];return K===void 0&&(K=new qi,R[H]=K),K.getHandSpace()},this.setFramebufferScaleFactor=function(H){s=H,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(H){l=H,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return a||o},this.setReferenceSpace=function(H){a=H},this.getBaseLayer=function(){return u!==null?u:p},this.getBinding=function(){return d===null&&v&&(d=new XRWebGLBinding(r,t)),d},this.getFrame=function(){return m},this.getSession=function(){return r},this.setSession=async function(H){if(r=H,r!==null){if(y=e.getRenderTarget(),r.addEventListener("select",N),r.addEventListener("selectstart",N),r.addEventListener("selectend",N),r.addEventListener("squeeze",N),r.addEventListener("squeezestart",N),r.addEventListener("squeezeend",N),r.addEventListener("end",B),r.addEventListener("inputsourceschange",q),x.xrCompatible!==!0&&await t.makeXRCompatible(),L=e.getPixelRatio(),e.getSize(I),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let K=null,$=null,le=null;x.depth&&(le=x.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,K=x.stencil?Qr:$r,$=x.stencil?rr:yi);let oe={colorFormat:t.RGBA8,depthFormat:le,scaleFactor:s};d=this.getBinding(),u=d.createProjectionLayer(oe),r.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),S=new dn(u.textureWidth,u.textureHeight,{format:tn,type:vn,depthTexture:new Dr(u.textureWidth,u.textureHeight,$,void 0,void 0,void 0,void 0,void 0,void 0,K),stencilBuffer:x.stencil,colorSpace:e.outputColorSpace,samples:x.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1})}else{let K={antialias:x.antialias,alpha:!0,depth:x.depth,stencil:x.stencil,framebufferScaleFactor:s};p=new XRWebGLLayer(r,t,K),r.updateRenderState({baseLayer:p}),e.setPixelRatio(1),e.setSize(p.framebufferWidth,p.framebufferHeight,!1),S=new dn(p.framebufferWidth,p.framebufferHeight,{format:tn,type:vn,colorSpace:e.outputColorSpace,stencilBuffer:x.stencil,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(c),a=null,o=await r.requestReferenceSpace(l),Y.setContext(r),Y.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return f.getDepthTexture()};let Z=new U,re=new U;function ae(H,K){K===null?H.matrixWorld.copy(H.matrix):H.matrixWorld.multiplyMatrices(K.matrixWorld,H.matrix),H.matrixWorldInverse.copy(H.matrixWorld).invert()}this.updateCamera=function(H){if(r===null)return;let K=H.near,$=H.far;f.texture!==null&&(f.depthNear>0&&(K=f.depthNear),f.depthFar>0&&($=f.depthFar)),G.near=X.near=P.near=K,G.far=X.far=P.far=$,te===G.near&&O===G.far||(r.updateRenderState({depthNear:G.near,depthFar:G.far}),te=G.near,O=G.far),G.layers.mask=6|H.layers.mask,P.layers.mask=3&G.layers.mask,X.layers.mask=5&G.layers.mask;let le=H.parent,oe=G.cameras;ae(G,le);for(let E=0;E<oe.length;E++)ae(oe[E],le);oe.length===2?(function(E,C,V){Z.setFromMatrixPosition(C.matrixWorld),re.setFromMatrixPosition(V.matrixWorld);let T=Z.distanceTo(re),_=C.projectionMatrix.elements,b=V.projectionMatrix.elements,A=_[14]/(_[10]-1),w=_[14]/(_[10]+1),k=(_[9]+1)/_[5],F=(_[9]-1)/_[5],z=(_[8]-1)/_[0],W=(b[8]+1)/b[0],ie=A*z,Q=A*W,he=T/(-z+W),me=he*-z;if(C.matrixWorld.decompose(E.position,E.quaternion,E.scale),E.translateX(me),E.translateZ(he),E.matrixWorld.compose(E.position,E.quaternion,E.scale),E.matrixWorldInverse.copy(E.matrixWorld).invert(),_[10]===-1)E.projectionMatrix.copy(C.projectionMatrix),E.projectionMatrixInverse.copy(C.projectionMatrixInverse);else{let ge=A+he,_e=w+he,Ee=ie-me,Te=Q+(T-me),fe=k*w/_e*ge,Me=F*w/_e*ge;E.projectionMatrix.makePerspective(Ee,Te,fe,Me,ge,_e),E.projectionMatrixInverse.copy(E.projectionMatrix).invert()}})(G,P,X):G.projectionMatrix.copy(P.projectionMatrix),(function(E,C,V){V===null?E.matrix.copy(C.matrixWorld):(E.matrix.copy(V.matrixWorld),E.matrix.invert(),E.matrix.multiply(C.matrixWorld)),E.matrix.decompose(E.position,E.quaternion,E.scale),E.updateMatrixWorld(!0),E.projectionMatrix.copy(C.projectionMatrix),E.projectionMatrixInverse.copy(C.projectionMatrixInverse),E.isPerspectiveCamera&&(E.fov=2*Vs*Math.atan(1/E.projectionMatrix.elements[5]),E.zoom=1)})(H,G,le)},this.getCamera=function(){return G},this.getFoveation=function(){if(u!==null||p!==null)return c},this.setFoveation=function(H){c=H,u!==null&&(u.fixedFoveation=H),p!==null&&p.fixedFoveation!==void 0&&(p.fixedFoveation=H)},this.hasDepthSensing=function(){return f.texture!==null},this.getDepthSensingMesh=function(){return f.getMesh(G)},this.getCameraTexture=function(H){return g[H]};let de=null,Y=new Eu;Y.setAnimationLoop(function(H,K){if(h=K.getViewerPose(a||o),m=K,h!==null){let $=h.views;p!==null&&(e.setRenderTargetFramebuffer(S,p.framebuffer),e.setRenderTarget(S));let le=!1;$.length!==G.cameras.length&&(G.cameras.length=0,le=!0);for(let E=0;E<$.length;E++){let C=$[E],V=null;if(p!==null)V=p.getViewport(C);else{let _=d.getViewSubImage(u,C);V=_.viewport,E===0&&(e.setRenderTargetTextures(S,_.colorTexture,_.depthStencilTexture),e.setRenderTarget(S))}let T=J[E];T===void 0&&(T=new Tt,T.layers.enable(E),T.viewport=new Ke,J[E]=T),T.matrix.fromArray(C.transform.matrix),T.matrix.decompose(T.position,T.quaternion,T.scale),T.projectionMatrix.fromArray(C.projectionMatrix),T.projectionMatrixInverse.copy(T.projectionMatrix).invert(),T.viewport.set(V.x,V.y,V.width,V.height),E===0&&(G.matrix.copy(T.matrix),G.matrix.decompose(G.position,G.quaternion,G.scale)),le===!0&&G.cameras.push(T)}let oe=r.enabledFeatures;if(oe&&oe.includes("depth-sensing")&&r.depthUsage=="gpu-optimized"&&v){d=n.getBinding();let E=d.getDepthInformation($[0]);E&&E.isValid&&E.texture&&f.init(E,r.renderState)}if(oe&&oe.includes("camera-access")&&v){e.state.unbindTexture(),d=n.getBinding();for(let E=0;E<$.length;E++){let C=$[E].camera;if(C){let V=g[C];V||(V=new Ur,g[C]=V);let T=d.getCameraImage(C);V.sourceTexture=T}}}}for(let $=0;$<R.length;$++){let le=M[$],oe=R[$];le!==null&&oe!==void 0&&oe.update(le,K,a||o)}de&&de(H,K),K.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:K}),m=null}),this.setAnimationLoop=function(H){de=H},this.dispose=function(){}}},Ti=new Et,Ef=new Ne;function Af(i,e){function t(r,s){r.matrixAutoUpdate===!0&&r.updateMatrix(),s.value.copy(r.matrix)}function n(r,s){r.opacity.value=s.opacity,s.color&&r.diffuse.value.copy(s.color),s.emissive&&r.emissive.value.copy(s.emissive).multiplyScalar(s.emissiveIntensity),s.map&&(r.map.value=s.map,t(s.map,r.mapTransform)),s.alphaMap&&(r.alphaMap.value=s.alphaMap,t(s.alphaMap,r.alphaMapTransform)),s.bumpMap&&(r.bumpMap.value=s.bumpMap,t(s.bumpMap,r.bumpMapTransform),r.bumpScale.value=s.bumpScale,s.side===Pt&&(r.bumpScale.value*=-1)),s.normalMap&&(r.normalMap.value=s.normalMap,t(s.normalMap,r.normalMapTransform),r.normalScale.value.copy(s.normalScale),s.side===Pt&&r.normalScale.value.negate()),s.displacementMap&&(r.displacementMap.value=s.displacementMap,t(s.displacementMap,r.displacementMapTransform),r.displacementScale.value=s.displacementScale,r.displacementBias.value=s.displacementBias),s.emissiveMap&&(r.emissiveMap.value=s.emissiveMap,t(s.emissiveMap,r.emissiveMapTransform)),s.specularMap&&(r.specularMap.value=s.specularMap,t(s.specularMap,r.specularMapTransform)),s.alphaTest>0&&(r.alphaTest.value=s.alphaTest);let o=e.get(s),l=o.envMap,c=o.envMapRotation;l&&(r.envMap.value=l,Ti.copy(c),Ti.x*=-1,Ti.y*=-1,Ti.z*=-1,l.isCubeTexture&&l.isRenderTargetTexture===!1&&(Ti.y*=-1,Ti.z*=-1),r.envMapRotation.value.setFromMatrix4(Ef.makeRotationFromEuler(Ti)),r.flipEnvMap.value=l.isCubeTexture&&l.isRenderTargetTexture===!1?-1:1,r.reflectivity.value=s.reflectivity,r.ior.value=s.ior,r.refractionRatio.value=s.refractionRatio),s.lightMap&&(r.lightMap.value=s.lightMap,r.lightMapIntensity.value=s.lightMapIntensity,t(s.lightMap,r.lightMapTransform)),s.aoMap&&(r.aoMap.value=s.aoMap,r.aoMapIntensity.value=s.aoMapIntensity,t(s.aoMap,r.aoMapTransform))}return{refreshFogUniforms:function(r,s){s.color.getRGB(r.fogColor.value,Vl(i)),s.isFog?(r.fogNear.value=s.near,r.fogFar.value=s.far):s.isFogExp2&&(r.fogDensity.value=s.density)},refreshMaterialUniforms:function(r,s,o,l,c){s.isMeshBasicMaterial||s.isMeshLambertMaterial?n(r,s):s.isMeshToonMaterial?(n(r,s),(function(a,h){h.gradientMap&&(a.gradientMap.value=h.gradientMap)})(r,s)):s.isMeshPhongMaterial?(n(r,s),(function(a,h){a.specular.value.copy(h.specular),a.shininess.value=Math.max(h.shininess,1e-4)})(r,s)):s.isMeshStandardMaterial?(n(r,s),(function(a,h){a.metalness.value=h.metalness,h.metalnessMap&&(a.metalnessMap.value=h.metalnessMap,t(h.metalnessMap,a.metalnessMapTransform)),a.roughness.value=h.roughness,h.roughnessMap&&(a.roughnessMap.value=h.roughnessMap,t(h.roughnessMap,a.roughnessMapTransform)),h.envMap&&(a.envMapIntensity.value=h.envMapIntensity)})(r,s),s.isMeshPhysicalMaterial&&(function(a,h,d){a.ior.value=h.ior,h.sheen>0&&(a.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),a.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(a.sheenColorMap.value=h.sheenColorMap,t(h.sheenColorMap,a.sheenColorMapTransform)),h.sheenRoughnessMap&&(a.sheenRoughnessMap.value=h.sheenRoughnessMap,t(h.sheenRoughnessMap,a.sheenRoughnessMapTransform))),h.clearcoat>0&&(a.clearcoat.value=h.clearcoat,a.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(a.clearcoatMap.value=h.clearcoatMap,t(h.clearcoatMap,a.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(a.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,t(h.clearcoatRoughnessMap,a.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(a.clearcoatNormalMap.value=h.clearcoatNormalMap,t(h.clearcoatNormalMap,a.clearcoatNormalMapTransform),a.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===Pt&&a.clearcoatNormalScale.value.negate())),h.dispersion>0&&(a.dispersion.value=h.dispersion),h.iridescence>0&&(a.iridescence.value=h.iridescence,a.iridescenceIOR.value=h.iridescenceIOR,a.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],a.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(a.iridescenceMap.value=h.iridescenceMap,t(h.iridescenceMap,a.iridescenceMapTransform)),h.iridescenceThicknessMap&&(a.iridescenceThicknessMap.value=h.iridescenceThicknessMap,t(h.iridescenceThicknessMap,a.iridescenceThicknessMapTransform))),h.transmission>0&&(a.transmission.value=h.transmission,a.transmissionSamplerMap.value=d.texture,a.transmissionSamplerSize.value.set(d.width,d.height),h.transmissionMap&&(a.transmissionMap.value=h.transmissionMap,t(h.transmissionMap,a.transmissionMapTransform)),a.thickness.value=h.thickness,h.thicknessMap&&(a.thicknessMap.value=h.thicknessMap,t(h.thicknessMap,a.thicknessMapTransform)),a.attenuationDistance.value=h.attenuationDistance,a.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(a.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(a.anisotropyMap.value=h.anisotropyMap,t(h.anisotropyMap,a.anisotropyMapTransform))),a.specularIntensity.value=h.specularIntensity,a.specularColor.value.copy(h.specularColor),h.specularColorMap&&(a.specularColorMap.value=h.specularColorMap,t(h.specularColorMap,a.specularColorMapTransform)),h.specularIntensityMap&&(a.specularIntensityMap.value=h.specularIntensityMap,t(h.specularIntensityMap,a.specularIntensityMapTransform))})(r,s,c)):s.isMeshMatcapMaterial?(n(r,s),(function(a,h){h.matcap&&(a.matcap.value=h.matcap)})(r,s)):s.isMeshDepthMaterial?n(r,s):s.isMeshDistanceMaterial?(n(r,s),(function(a,h){let d=e.get(h).light;a.referencePosition.value.setFromMatrixPosition(d.matrixWorld),a.nearDistance.value=d.shadow.camera.near,a.farDistance.value=d.shadow.camera.far})(r,s)):s.isMeshNormalMaterial?n(r,s):s.isLineBasicMaterial?((function(a,h){a.diffuse.value.copy(h.color),a.opacity.value=h.opacity,h.map&&(a.map.value=h.map,t(h.map,a.mapTransform))})(r,s),s.isLineDashedMaterial&&(function(a,h){a.dashSize.value=h.dashSize,a.totalSize.value=h.dashSize+h.gapSize,a.scale.value=h.scale})(r,s)):s.isPointsMaterial?(function(a,h,d,u){a.diffuse.value.copy(h.color),a.opacity.value=h.opacity,a.size.value=h.size*d,a.scale.value=.5*u,h.map&&(a.map.value=h.map,t(h.map,a.uvTransform)),h.alphaMap&&(a.alphaMap.value=h.alphaMap,t(h.alphaMap,a.alphaMapTransform)),h.alphaTest>0&&(a.alphaTest.value=h.alphaTest)})(r,s,o,l):s.isSpriteMaterial?(function(a,h){a.diffuse.value.copy(h.color),a.opacity.value=h.opacity,a.rotation.value=h.rotation,h.map&&(a.map.value=h.map,t(h.map,a.mapTransform)),h.alphaMap&&(a.alphaMap.value=h.alphaMap,t(h.alphaMap,a.alphaMapTransform)),h.alphaTest>0&&(a.alphaTest.value=h.alphaTest)})(r,s):s.isShadowMaterial?(r.color.value.copy(s.color),r.opacity.value=s.opacity):s.isShaderMaterial&&(s.uniformsNeedUpdate=!1)}}}function Cf(i,e,t,n){let r={},s={},o=[],l=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function c(d,u,p,m){let v=d.value,f=u+"_"+p;if(m[f]===void 0)return m[f]=typeof v=="number"||typeof v=="boolean"?v:v.clone(),!0;{let g=m[f];if(typeof v=="number"||typeof v=="boolean"){if(g!==v)return m[f]=v,!0}else if(g.equals(v)===!1)return g.copy(v),!0}return!1}function a(d){let u={boundary:0,storage:0};return typeof d=="number"||typeof d=="boolean"?(u.boundary=4,u.storage=4):d.isVector2?(u.boundary=8,u.storage=8):d.isVector3||d.isColor?(u.boundary=16,u.storage=12):d.isVector4?(u.boundary=16,u.storage=16):d.isMatrix3?(u.boundary=48,u.storage=48):d.isMatrix4?(u.boundary=64,u.storage=64):d.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",d),u}function h(d){let u=d.target;u.removeEventListener("dispose",h);let p=o.indexOf(u.__bindingPointIndex);o.splice(p,1),i.deleteBuffer(r[u.id]),delete r[u.id],delete s[u.id]}return{bind:function(d,u){let p=u.program;n.uniformBlockBinding(d,p)},update:function(d,u){let p=r[d.id];p===void 0&&((function(f){let g=f.uniforms,x=0,y=16;for(let R=0,M=g.length;R<M;R++){let I=Array.isArray(g[R])?g[R]:[g[R]];for(let L=0,P=I.length;L<P;L++){let X=I[L],J=Array.isArray(X.value)?X.value:[X.value];for(let G=0,te=J.length;G<te;G++){let O=a(J[G]),N=x%y,B=N%O.boundary,q=N+B;x+=B,q!==0&&y-q<O.storage&&(x+=y-q),X.__data=new Float32Array(O.storage/Float32Array.BYTES_PER_ELEMENT),X.__offset=x,x+=O.storage}}}let S=x%y;S>0&&(x+=y-S),f.__size=x,f.__cache={}})(d),p=(function(f){let g=(function(){for(let R=0;R<l;R++)if(o.indexOf(R)===-1)return o.push(R),R;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0})();f.__bindingPointIndex=g;let x=i.createBuffer(),y=f.__size,S=f.usage;return i.bindBuffer(i.UNIFORM_BUFFER,x),i.bufferData(i.UNIFORM_BUFFER,y,S),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,g,x),x})(d),r[d.id]=p,d.addEventListener("dispose",h));let m=u.program;n.updateUBOMapping(d,m);let v=e.render.frame;s[d.id]!==v&&((function(f){let g=r[f.id],x=f.uniforms,y=f.__cache;i.bindBuffer(i.UNIFORM_BUFFER,g);for(let S=0,R=x.length;S<R;S++){let M=Array.isArray(x[S])?x[S]:[x[S]];for(let I=0,L=M.length;I<L;I++){let P=M[I];if(c(P,S,I,y)===!0){let X=P.__offset,J=Array.isArray(P.value)?P.value:[P.value],G=0;for(let te=0;te<J.length;te++){let O=J[te],N=a(O);typeof O=="number"||typeof O=="boolean"?(P.__data[0]=O,i.bufferSubData(i.UNIFORM_BUFFER,X+G,P.__data)):O.isMatrix3?(P.__data[0]=O.elements[0],P.__data[1]=O.elements[1],P.__data[2]=O.elements[2],P.__data[3]=0,P.__data[4]=O.elements[3],P.__data[5]=O.elements[4],P.__data[6]=O.elements[5],P.__data[7]=0,P.__data[8]=O.elements[6],P.__data[9]=O.elements[7],P.__data[10]=O.elements[8],P.__data[11]=0):(O.toArray(P.__data,G),G+=N.storage/Float32Array.BYTES_PER_ELEMENT)}i.bufferSubData(i.UNIFORM_BUFFER,X,P.__data)}}}i.bindBuffer(i.UNIFORM_BUFFER,null)})(d),s[d.id]=v)},dispose:function(){for(let d in r)i.deleteBuffer(r[d]);o=[],r={},s={}}}}var Ya=class{constructor(e={}){let{canvas:t=Zh(),context:n=null,depth:r=!0,stencil:s=!1,alpha:o=!1,antialias:l=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:a=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1}=e,p;if(this.isWebGLRenderer=!0,n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=o;let m=new Uint32Array(4),v=new Int32Array(4),f=null,g=null,x=[],y=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Un,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let S=this,R=!1;this._outputColorSpace=nt;let M=0,I=0,L=null,P=-1,X=null,J=new Ke,G=new Ke,te=null,O=new Ce(0),N=0,B=t.width,q=t.height,Z=1,re=null,ae=null,de=new Ke(0,0,B,q),Y=new Ke(0,0,B,q),H=!1,K=new qn,$=!1,le=!1,oe=new Ne,E=new U,C=new Ke,V={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},T=!1;function _(){return L===null?Z:1}let b,A,w,k,F,z,W,ie,Q,he,me,ge,_e,Ee,Te,fe,Me,we,Ze,xe,Ve,Be,qt,bn,j=n;function ft(D,ee){return t.getContext(D,ee)}try{let D={alpha:!0,depth:r,stencil:s,antialias:l,premultipliedAlpha:c,preserveDrawingBuffer:a,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"180"}`),t.addEventListener("webglcontextlost",ti,!1),t.addEventListener("webglcontextrestored",ni,!1),t.addEventListener("webglcontextcreationerror",pr,!1),j===null){let ee="webgl2";if(j=ft(ee,D),j===null)throw ft(ee)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(D){throw console.error("THREE.WebGLRenderer: "+D.message),D}function Mt(){b=new cp(j),b.init(),Be=new wf(j,b),A=new rp(j,b,e,Be),w=new Sf(j,b),A.reversedDepthBuffer&&u&&w.buffers.depth.setReversed(!0),k=new dp(j),F=new pf,z=new Tf(j,b,w,F,A,Be,k),W=new ap(S),ie=new lp(S),Q=new Qd(j),qt=new np(j,Q),he=new hp(j,Q,k,qt),me=new fp(j,he,Q,k),Ze=new pp(j,A,z),fe=new sp(F),ge=new df(S,W,ie,b,A,qt,fe),_e=new Af(S,F),Ee=new mf,Te=new yf(b),we=new tp(S,W,ie,w,me,p,c),Me=new Mf(S,me,A),bn=new Cf(j,k,A,w),xe=new ip(j,b,k),Ve=new up(j,b,k),k.programs=ge.programs,S.capabilities=A,S.extensions=b,S.properties=F,S.renderLists=Ee,S.shadowMap=Me,S.state=w,S.info=k}Mt();let et=new sc(S,j);function ti(D){D.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),R=!0}function ni(){console.log("THREE.WebGLRenderer: Context Restored."),R=!1;let D=k.autoReset,ee=Me.enabled,se=Me.autoUpdate,ce=Me.needsUpdate,ne=Me.type;Mt(),k.autoReset=D,Me.enabled=ee,Me.autoUpdate=se,Me.needsUpdate=ce,Me.type=ne}function pr(D){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",D.statusMessage)}function os(D){let ee=D.target;ee.removeEventListener("dispose",os),(function(se){(function(ce){let ne=F.get(ce).programs;ne!==void 0&&(ne.forEach(function(pe){ge.releaseProgram(pe)}),ce.isShaderMaterial&&ge.releaseShaderCache(ce))})(se),F.remove(se)})(ee)}function io(D,ee,se){D.transparent===!0&&D.side===rt&&D.forceSinglePass===!1?(D.side=Pt,D.needsUpdate=!0,cs(D,ee,se),D.side=gi,D.needsUpdate=!0,cs(D,ee,se),D.side=rt):cs(D,ee,se)}this.xr=et,this.getContext=function(){return j},this.getContextAttributes=function(){return j.getContextAttributes()},this.forceContextLoss=function(){let D=b.get("WEBGL_lose_context");D&&D.loseContext()},this.forceContextRestore=function(){let D=b.get("WEBGL_lose_context");D&&D.restoreContext()},this.getPixelRatio=function(){return Z},this.setPixelRatio=function(D){D!==void 0&&(Z=D,this.setSize(B,q,!1))},this.getSize=function(D){return D.set(B,q)},this.setSize=function(D,ee,se=!0){et.isPresenting?console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting."):(B=D,q=ee,t.width=Math.floor(D*Z),t.height=Math.floor(ee*Z),se===!0&&(t.style.width=D+"px",t.style.height=ee+"px"),this.setViewport(0,0,D,ee))},this.getDrawingBufferSize=function(D){return D.set(B*Z,q*Z).floor()},this.setDrawingBufferSize=function(D,ee,se){B=D,q=ee,Z=se,t.width=Math.floor(D*se),t.height=Math.floor(ee*se),this.setViewport(0,0,D,ee)},this.getCurrentViewport=function(D){return D.copy(J)},this.getViewport=function(D){return D.copy(de)},this.setViewport=function(D,ee,se,ce){D.isVector4?de.set(D.x,D.y,D.z,D.w):de.set(D,ee,se,ce),w.viewport(J.copy(de).multiplyScalar(Z).round())},this.getScissor=function(D){return D.copy(Y)},this.setScissor=function(D,ee,se,ce){D.isVector4?Y.set(D.x,D.y,D.z,D.w):Y.set(D,ee,se,ce),w.scissor(G.copy(Y).multiplyScalar(Z).round())},this.getScissorTest=function(){return H},this.setScissorTest=function(D){w.setScissorTest(H=D)},this.setOpaqueSort=function(D){re=D},this.setTransparentSort=function(D){ae=D},this.getClearColor=function(D){return D.copy(we.getClearColor())},this.setClearColor=function(){we.setClearColor(...arguments)},this.getClearAlpha=function(){return we.getClearAlpha()},this.setClearAlpha=function(){we.setClearAlpha(...arguments)},this.clear=function(D=!0,ee=!0,se=!0){let ce=0;if(D){let ne=!1;if(L!==null){let pe=L.texture.format;ne=pe===hl||pe===cl||pe===za}if(ne){let pe=L.texture.type,ye=pe===vn||pe===yi||pe===nr||pe===rr||pe===Oa||pe===Ba,be=we.getClearColor(),Ae=we.getClearAlpha(),Pe=be.r,Le=be.g,Ie=be.b;ye?(m[0]=Pe,m[1]=Le,m[2]=Ie,m[3]=Ae,j.clearBufferuiv(j.COLOR,0,m)):(v[0]=Pe,v[1]=Le,v[2]=Ie,v[3]=Ae,j.clearBufferiv(j.COLOR,0,v))}else ce|=j.COLOR_BUFFER_BIT}ee&&(ce|=j.DEPTH_BUFFER_BIT),se&&(ce|=j.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),j.clear(ce)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",ti,!1),t.removeEventListener("webglcontextrestored",ni,!1),t.removeEventListener("webglcontextcreationerror",pr,!1),we.dispose(),Ee.dispose(),Te.dispose(),F.dispose(),W.dispose(),ie.dispose(),me.dispose(),qt.dispose(),bn.dispose(),ge.dispose(),et.dispose(),et.removeEventListener("sessionstart",gc),et.removeEventListener("sessionend",vc),ii.stop()},this.renderBufferDirect=function(D,ee,se,ce,ne,pe){ee===null&&(ee=V);let ye=ne.isMesh&&ne.matrixWorld.determinant()<0,be=(function(He,tt,vt,ke,Ue){tt.isScene!==!0&&(tt=V),z.resetTextureUnits();let Yt=tt.fog,ao=ke.isMeshStandardMaterial?tt.environment:null,hs=L===null?S.outputColorSpace:L.isXRRenderTarget===!0?L.texture.colorSpace:hi,Fn=(ke.isMeshStandardMaterial?ie:W).get(ke.envMap||ao),rn=ke.vertexColors===!0&&!!vt.attributes.color&&vt.attributes.color.itemSize===4,Ci=!!vt.attributes.tangent&&(!!ke.normalMap||ke.anisotropy>0),Sn=!!vt.morphAttributes.position,oo=!!vt.morphAttributes.normal,Ri=!!vt.morphAttributes.color,Sc=Un;ke.toneMapped&&(L!==null&&L.isXRRenderTarget!==!0||(Sc=S.toneMapping));let Tc=vt.morphAttributes.position||vt.morphAttributes.normal||vt.morphAttributes.color,ld=Tc!==void 0?Tc.length:0,We=F.get(ke),cd=g.state.lights;if($===!0&&(le===!0||He!==X)){let Wt=He===X&&ke.id===P;fe.setState(ke,He,Wt)}let Zt=!1;ke.version===We.__version?We.needsLights&&We.lightsStateVersion!==cd.state.version||We.outputColorSpace!==hs||Ue.isBatchedMesh&&We.batching===!1?Zt=!0:Ue.isBatchedMesh||We.batching!==!0?Ue.isBatchedMesh&&We.batchingColor===!0&&Ue.colorTexture===null||Ue.isBatchedMesh&&We.batchingColor===!1&&Ue.colorTexture!==null||Ue.isInstancedMesh&&We.instancing===!1?Zt=!0:Ue.isInstancedMesh||We.instancing!==!0?Ue.isSkinnedMesh&&We.skinning===!1?Zt=!0:Ue.isSkinnedMesh||We.skinning!==!0?Ue.isInstancedMesh&&We.instancingColor===!0&&Ue.instanceColor===null||Ue.isInstancedMesh&&We.instancingColor===!1&&Ue.instanceColor!==null||Ue.isInstancedMesh&&We.instancingMorph===!0&&Ue.morphTexture===null||Ue.isInstancedMesh&&We.instancingMorph===!1&&Ue.morphTexture!==null||We.envMap!==Fn||ke.fog===!0&&We.fog!==Yt?Zt=!0:We.numClippingPlanes===void 0||We.numClippingPlanes===fe.numPlanes&&We.numIntersection===fe.numIntersection?(We.vertexAlphas!==rn||We.vertexTangents!==Ci||We.morphTargets!==Sn||We.morphNormals!==oo||We.morphColors!==Ri||We.toneMapping!==Sc||We.morphTargetsCount!==ld)&&(Zt=!0):Zt=!0:Zt=!0:Zt=!0:Zt=!0:(Zt=!0,We.__version=ke.version);let ri=We.currentProgram;Zt===!0&&(ri=cs(ke,tt,Ue));let wc=!1,fr=!1,lo=!1,lt=ri.getUniforms(),On=We.uniforms;if(w.useProgram(ri.program)&&(wc=!0,fr=!0,lo=!0),ke.id!==P&&(P=ke.id,fr=!0),wc||X!==He){w.buffers.depth.getReversed()&&He.reversedDepth!==!0&&(He._reversedDepth=!0,He.updateProjectionMatrix()),lt.setValue(j,"projectionMatrix",He.projectionMatrix),lt.setValue(j,"viewMatrix",He.matrixWorldInverse);let Wt=lt.map.cameraPosition;Wt!==void 0&&Wt.setValue(j,E.setFromMatrixPosition(He.matrixWorld)),A.logarithmicDepthBuffer&&lt.setValue(j,"logDepthBufFC",2/(Math.log(He.far+1)/Math.LN2)),(ke.isMeshPhongMaterial||ke.isMeshToonMaterial||ke.isMeshLambertMaterial||ke.isMeshBasicMaterial||ke.isMeshStandardMaterial||ke.isShaderMaterial)&&lt.setValue(j,"isOrthographic",He.isOrthographicCamera===!0),X!==He&&(X=He,fr=!0,lo=!0)}if(Ue.isSkinnedMesh){lt.setOptional(j,Ue,"bindMatrix"),lt.setOptional(j,Ue,"bindMatrixInverse");let Wt=Ue.skeleton;Wt&&(Wt.boneTexture===null&&Wt.computeBoneTexture(),lt.setValue(j,"boneTexture",Wt.boneTexture,z))}Ue.isBatchedMesh&&(lt.setOptional(j,Ue,"batchingTexture"),lt.setValue(j,"batchingTexture",Ue._matricesTexture,z),lt.setOptional(j,Ue,"batchingIdTexture"),lt.setValue(j,"batchingIdTexture",Ue._indirectTexture,z),lt.setOptional(j,Ue,"batchingColorTexture"),Ue._colorsTexture!==null&&lt.setValue(j,"batchingColorTexture",Ue._colorsTexture,z));let co=vt.morphAttributes;co.position===void 0&&co.normal===void 0&&co.color===void 0||Ze.update(Ue,vt,ri),(fr||We.receiveShadow!==Ue.receiveShadow)&&(We.receiveShadow=Ue.receiveShadow,lt.setValue(j,"receiveShadow",Ue.receiveShadow)),ke.isMeshGouraudMaterial&&ke.envMap!==null&&(On.envMap.value=Fn,On.flipEnvMap.value=Fn.isCubeTexture&&Fn.isRenderTargetTexture===!1?-1:1),ke.isMeshStandardMaterial&&ke.envMap===null&&tt.environment!==null&&(On.envMapIntensity.value=tt.environmentIntensity),fr&&(lt.setValue(j,"toneMappingExposure",S.toneMappingExposure),We.needsLights&&(Jt=lo,(sn=On).ambientLightColor.needsUpdate=Jt,sn.lightProbe.needsUpdate=Jt,sn.directionalLights.needsUpdate=Jt,sn.directionalLightShadows.needsUpdate=Jt,sn.pointLights.needsUpdate=Jt,sn.pointLightShadows.needsUpdate=Jt,sn.spotLights.needsUpdate=Jt,sn.spotLightShadows.needsUpdate=Jt,sn.rectAreaLights.needsUpdate=Jt,sn.hemisphereLights.needsUpdate=Jt),Yt&&ke.fog===!0&&_e.refreshFogUniforms(On,Yt),_e.refreshMaterialUniforms(On,ke,Z,q,g.state.transmissionRenderTarget[He.id]),or.upload(j,Mc(We),On,z));var sn,Jt;if(ke.isShaderMaterial&&ke.uniformsNeedUpdate===!0&&(or.upload(j,Mc(We),On,z),ke.uniformsNeedUpdate=!1),ke.isSpriteMaterial&&lt.setValue(j,"center",Ue.center),lt.setValue(j,"modelViewMatrix",Ue.modelViewMatrix),lt.setValue(j,"normalMatrix",Ue.normalMatrix),lt.setValue(j,"modelMatrix",Ue.matrixWorld),ke.isShaderMaterial||ke.isRawShaderMaterial){let Wt=ke.uniformsGroups;for(let ho=0,hd=Wt.length;ho<hd;ho++){let Ec=Wt[ho];bn.update(Ec,ri),bn.bind(Ec,ri)}}return ri})(D,ee,se,ce,ne);w.setMaterial(ce,ye);let Ae=se.index,Pe=1;if(ce.wireframe===!0){if(Ae=he.getWireframeAttribute(se),Ae===void 0)return;Pe=2}let Le=se.drawRange,Ie=se.attributes.position,ze=Le.start*Pe,$e=(Le.start+Le.count)*Pe;pe!==null&&(ze=Math.max(ze,pe.start*Pe),$e=Math.min($e,(pe.start+pe.count)*Pe)),Ae!==null?(ze=Math.max(ze,0),$e=Math.min($e,Ae.count)):Ie!=null&&(ze=Math.max(ze,0),$e=Math.min($e,Ie.count));let st=$e-ze;if(st<0||st===1/0)return;let ot;qt.setup(ne,ce,be,se,Ae);let Qe=xe;if(Ae!==null&&(ot=Q.get(Ae),Qe=Ve,Qe.setIndex(ot)),ne.isMesh)ce.wireframe===!0?(w.setLineWidth(ce.wireframeLinewidth*_()),Qe.setMode(j.LINES)):Qe.setMode(j.TRIANGLES);else if(ne.isLine){let He=ce.linewidth;He===void 0&&(He=1),w.setLineWidth(He*_()),ne.isLineSegments?Qe.setMode(j.LINES):ne.isLineLoop?Qe.setMode(j.LINE_LOOP):Qe.setMode(j.LINE_STRIP)}else ne.isPoints?Qe.setMode(j.POINTS):ne.isSprite&&Qe.setMode(j.TRIANGLES);if(ne.isBatchedMesh)if(ne._multiDrawInstances!==null)Hi("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),Qe.renderMultiDrawInstances(ne._multiDrawStarts,ne._multiDrawCounts,ne._multiDrawCount,ne._multiDrawInstances);else if(b.get("WEBGL_multi_draw"))Qe.renderMultiDraw(ne._multiDrawStarts,ne._multiDrawCounts,ne._multiDrawCount);else{let He=ne._multiDrawStarts,tt=ne._multiDrawCounts,vt=ne._multiDrawCount,ke=Ae?Q.get(Ae).bytesPerElement:1,Ue=F.get(ce).currentProgram.getUniforms();for(let Yt=0;Yt<vt;Yt++)Ue.setValue(j,"_gl_DrawID",Yt),Qe.render(He[Yt]/ke,tt[Yt])}else if(ne.isInstancedMesh)Qe.renderInstances(ze,st,ne.count);else if(se.isInstancedBufferGeometry){let He=se._maxInstanceCount!==void 0?se._maxInstanceCount:1/0,tt=Math.min(se.instanceCount,He);Qe.renderInstances(ze,st,tt)}else Qe.render(ze,st)},this.compile=function(D,ee,se=null){se===null&&(se=D),g=Te.get(se),g.init(ee),y.push(g),se.traverseVisible(function(ne){ne.isLight&&ne.layers.test(ee.layers)&&(g.pushLight(ne),ne.castShadow&&g.pushShadow(ne))}),D!==se&&D.traverseVisible(function(ne){ne.isLight&&ne.layers.test(ee.layers)&&(g.pushLight(ne),ne.castShadow&&g.pushShadow(ne))}),g.setupLights();let ce=new Set;return D.traverse(function(ne){if(!(ne.isMesh||ne.isPoints||ne.isLine||ne.isSprite))return;let pe=ne.material;if(pe)if(Array.isArray(pe))for(let ye=0;ye<pe.length;ye++){let be=pe[ye];io(be,se,ne),ce.add(be)}else io(pe,se,ne),ce.add(pe)}),g=y.pop(),ce},this.compileAsync=function(D,ee,se=null){let ce=this.compile(D,ee,se);return new Promise(ne=>{function pe(){ce.forEach(function(ye){F.get(ye).currentProgram.isReady()&&ce.delete(ye)}),ce.size!==0?setTimeout(pe,10):ne(D)}b.get("KHR_parallel_shader_compile")!==null?pe():setTimeout(pe,10)})};let ro=null;function gc(){ii.stop()}function vc(){ii.start()}let ii=new Eu;function so(D,ee,se,ce){if(D.visible===!1)return;if(D.layers.test(ee.layers)){if(D.isGroup)se=D.renderOrder;else if(D.isLOD)D.autoUpdate===!0&&D.update(ee);else if(D.isLight)g.pushLight(D),D.castShadow&&g.pushShadow(D);else if(D.isSprite){if(!D.frustumCulled||K.intersectsSprite(D)){ce&&C.setFromMatrixPosition(D.matrixWorld).applyMatrix4(oe);let pe=me.update(D),ye=D.material;ye.visible&&f.push(D,pe,ye,se,C.z,null)}}else if((D.isMesh||D.isLine||D.isPoints)&&(!D.frustumCulled||K.intersectsObject(D))){let pe=me.update(D),ye=D.material;if(ce&&(D.boundingSphere!==void 0?(D.boundingSphere===null&&D.computeBoundingSphere(),C.copy(D.boundingSphere.center)):(pe.boundingSphere===null&&pe.computeBoundingSphere(),C.copy(pe.boundingSphere.center)),C.applyMatrix4(D.matrixWorld).applyMatrix4(oe)),Array.isArray(ye)){let be=pe.groups;for(let Ae=0,Pe=be.length;Ae<Pe;Ae++){let Le=be[Ae],Ie=ye[Le.materialIndex];Ie&&Ie.visible&&f.push(D,pe,Ie,se,C.z,Le)}}else ye.visible&&f.push(D,pe,ye,se,C.z,null)}}let ne=D.children;for(let pe=0,ye=ne.length;pe<ye;pe++)so(ne[pe],ee,se,ce)}function _c(D,ee,se,ce){let ne=D.opaque,pe=D.transmissive,ye=D.transparent;g.setupLightsView(se),$===!0&&fe.setGlobalState(S.clippingPlanes,se),ce&&w.viewport(J.copy(ce)),ne.length>0&&ls(ne,ee,se),pe.length>0&&ls(pe,ee,se),ye.length>0&&ls(ye,ee,se),w.buffers.depth.setTest(!0),w.buffers.depth.setMask(!0),w.buffers.color.setMask(!0),w.setPolygonOffset(!1)}function xc(D,ee,se,ce){if((se.isScene===!0?se.overrideMaterial:null)!==null)return;g.state.transmissionRenderTarget[ce.id]===void 0&&(g.state.transmissionRenderTarget[ce.id]=new dn(1,1,{generateMipmaps:!0,type:b.has("EXT_color_buffer_half_float")||b.has("EXT_color_buffer_float")?ir:vn,minFilter:xi,samples:4,stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:Xe.workingColorSpace}));let ne=g.state.transmissionRenderTarget[ce.id],pe=ce.viewport||J;ne.setSize(pe.z*S.transmissionResolutionScale,pe.w*S.transmissionResolutionScale);let ye=S.getRenderTarget(),be=S.getActiveCubeFace(),Ae=S.getActiveMipmapLevel();S.setRenderTarget(ne),S.getClearColor(O),N=S.getClearAlpha(),N<1&&S.setClearColor(16777215,.5),S.clear(),T&&we.render(se);let Pe=S.toneMapping;S.toneMapping=Un;let Le=ce.viewport;if(ce.viewport!==void 0&&(ce.viewport=void 0),g.setupLightsView(ce),$===!0&&fe.setGlobalState(S.clippingPlanes,ce),ls(D,se,ce),z.updateMultisampleRenderTarget(ne),z.updateRenderTargetMipmap(ne),b.has("WEBGL_multisampled_render_to_texture")===!1){let Ie=!1;for(let ze=0,$e=ee.length;ze<$e;ze++){let st=ee[ze],ot=st.object,Qe=st.geometry,He=st.material,tt=st.group;if(He.side===rt&&ot.layers.test(ce.layers)){let vt=He.side;He.side=Pt,He.needsUpdate=!0,yc(ot,se,ce,Qe,He,tt),He.side=vt,He.needsUpdate=!0,Ie=!0}}Ie===!0&&(z.updateMultisampleRenderTarget(ne),z.updateRenderTargetMipmap(ne))}S.setRenderTarget(ye,be,Ae),S.setClearColor(O,N),Le!==void 0&&(ce.viewport=Le),S.toneMapping=Pe}function ls(D,ee,se){let ce=ee.isScene===!0?ee.overrideMaterial:null;for(let ne=0,pe=D.length;ne<pe;ne++){let ye=D[ne],be=ye.object,Ae=ye.geometry,Pe=ye.group,Le=ye.material;Le.allowOverride===!0&&ce!==null&&(Le=ce),be.layers.test(se.layers)&&yc(be,ee,se,Ae,Le,Pe)}}function yc(D,ee,se,ce,ne,pe){D.onBeforeRender(S,ee,se,ce,ne,pe),D.modelViewMatrix.multiplyMatrices(se.matrixWorldInverse,D.matrixWorld),D.normalMatrix.getNormalMatrix(D.modelViewMatrix),ne.onBeforeRender(S,ee,se,ce,D,pe),ne.transparent===!0&&ne.side===rt&&ne.forceSinglePass===!1?(ne.side=Pt,ne.needsUpdate=!0,S.renderBufferDirect(se,ee,ce,ne,D,pe),ne.side=gi,ne.needsUpdate=!0,S.renderBufferDirect(se,ee,ce,ne,D,pe),ne.side=rt):S.renderBufferDirect(se,ee,ce,ne,D,pe),D.onAfterRender(S,ee,se,ce,ne,pe)}function cs(D,ee,se){ee.isScene!==!0&&(ee=V);let ce=F.get(D),ne=g.state.lights,pe=g.state.shadowsArray,ye=ne.state.version,be=ge.getParameters(D,ne.state,pe,ee,se),Ae=ge.getProgramCacheKey(be),Pe=ce.programs;ce.environment=D.isMeshStandardMaterial?ee.environment:null,ce.fog=ee.fog,ce.envMap=(D.isMeshStandardMaterial?ie:W).get(D.envMap||ce.environment),ce.envMapRotation=ce.environment!==null&&D.envMap===null?ee.environmentRotation:D.envMapRotation,Pe===void 0&&(D.addEventListener("dispose",os),Pe=new Map,ce.programs=Pe);let Le=Pe.get(Ae);if(Le!==void 0){if(ce.currentProgram===Le&&ce.lightsStateVersion===ye)return bc(D,be),Le}else be.uniforms=ge.getUniforms(D),D.onBeforeCompile(be,S),Le=ge.acquireProgram(be,Ae),Pe.set(Ae,Le),ce.uniforms=be.uniforms;let Ie=ce.uniforms;return(D.isShaderMaterial||D.isRawShaderMaterial)&&D.clipping!==!0||(Ie.clippingPlanes=fe.uniform),bc(D,be),ce.needsLights=(function(ze){return ze.isMeshLambertMaterial||ze.isMeshToonMaterial||ze.isMeshPhongMaterial||ze.isMeshStandardMaterial||ze.isShadowMaterial||ze.isShaderMaterial&&ze.lights===!0})(D),ce.lightsStateVersion=ye,ce.needsLights&&(Ie.ambientLightColor.value=ne.state.ambient,Ie.lightProbe.value=ne.state.probe,Ie.directionalLights.value=ne.state.directional,Ie.directionalLightShadows.value=ne.state.directionalShadow,Ie.spotLights.value=ne.state.spot,Ie.spotLightShadows.value=ne.state.spotShadow,Ie.rectAreaLights.value=ne.state.rectArea,Ie.ltc_1.value=ne.state.rectAreaLTC1,Ie.ltc_2.value=ne.state.rectAreaLTC2,Ie.pointLights.value=ne.state.point,Ie.pointLightShadows.value=ne.state.pointShadow,Ie.hemisphereLights.value=ne.state.hemi,Ie.directionalShadowMap.value=ne.state.directionalShadowMap,Ie.directionalShadowMatrix.value=ne.state.directionalShadowMatrix,Ie.spotShadowMap.value=ne.state.spotShadowMap,Ie.spotLightMatrix.value=ne.state.spotLightMatrix,Ie.spotLightMap.value=ne.state.spotLightMap,Ie.pointShadowMap.value=ne.state.pointShadowMap,Ie.pointShadowMatrix.value=ne.state.pointShadowMatrix),ce.currentProgram=Le,ce.uniformsList=null,Le}function Mc(D){if(D.uniformsList===null){let ee=D.currentProgram.getUniforms();D.uniformsList=or.seqWithValue(ee.seq,D.uniforms)}return D.uniformsList}function bc(D,ee){let se=F.get(D);se.outputColorSpace=ee.outputColorSpace,se.batching=ee.batching,se.batchingColor=ee.batchingColor,se.instancing=ee.instancing,se.instancingColor=ee.instancingColor,se.instancingMorph=ee.instancingMorph,se.skinning=ee.skinning,se.morphTargets=ee.morphTargets,se.morphNormals=ee.morphNormals,se.morphColors=ee.morphColors,se.morphTargetsCount=ee.morphTargetsCount,se.numClippingPlanes=ee.numClippingPlanes,se.numIntersection=ee.numClipIntersection,se.vertexAlphas=ee.vertexAlphas,se.vertexTangents=ee.vertexTangents,se.toneMapping=ee.toneMapping}ii.setAnimationLoop(function(D){ro&&ro(D)}),typeof self<"u"&&ii.setContext(self),this.setAnimationLoop=function(D){ro=D,et.setAnimationLoop(D),D===null?ii.stop():ii.start()},et.addEventListener("sessionstart",gc),et.addEventListener("sessionend",vc),this.render=function(D,ee){if(ee!==void 0&&ee.isCamera!==!0)return void console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");if(R===!0)return;if(D.matrixWorldAutoUpdate===!0&&D.updateMatrixWorld(),ee.parent===null&&ee.matrixWorldAutoUpdate===!0&&ee.updateMatrixWorld(),et.enabled===!0&&et.isPresenting===!0&&(et.cameraAutoUpdate===!0&&et.updateCamera(ee),ee=et.getCamera()),D.isScene===!0&&D.onBeforeRender(S,D,ee,L),g=Te.get(D,y.length),g.init(ee),y.push(g),oe.multiplyMatrices(ee.projectionMatrix,ee.matrixWorldInverse),K.setFromProjectionMatrix(oe,In,ee.reversedDepth),le=this.localClippingEnabled,$=fe.init(this.clippingPlanes,le),f=Ee.get(D,x.length),f.init(),x.push(f),et.enabled===!0&&et.isPresenting===!0){let pe=S.xr.getDepthSensingMesh();pe!==null&&so(pe,ee,-1/0,S.sortObjects)}so(D,ee,0,S.sortObjects),f.finish(),S.sortObjects===!0&&f.sort(re,ae),T=et.enabled===!1||et.isPresenting===!1||et.hasDepthSensing()===!1,T&&we.addToRenderList(f,D),this.info.render.frame++,$===!0&&fe.beginShadows();let se=g.state.shadowsArray;Me.render(se,D,ee),$===!0&&fe.endShadows(),this.info.autoReset===!0&&this.info.reset();let ce=f.opaque,ne=f.transmissive;if(g.setupLights(),ee.isArrayCamera){let pe=ee.cameras;if(ne.length>0)for(let ye=0,be=pe.length;ye<be;ye++)xc(ce,ne,D,pe[ye]);T&&we.render(D);for(let ye=0,be=pe.length;ye<be;ye++){let Ae=pe[ye];_c(f,D,Ae,Ae.viewport)}}else ne.length>0&&xc(ce,ne,D,ee),T&&we.render(D),_c(f,D,ee);L!==null&&I===0&&(z.updateMultisampleRenderTarget(L),z.updateRenderTargetMipmap(L)),D.isScene===!0&&D.onAfterRender(S,D,ee),qt.resetDefaultState(),P=-1,X=null,y.pop(),y.length>0?(g=y[y.length-1],$===!0&&fe.setGlobalState(S.clippingPlanes,g.state.camera)):g=null,x.pop(),f=x.length>0?x[x.length-1]:null},this.getActiveCubeFace=function(){return M},this.getActiveMipmapLevel=function(){return I},this.getRenderTarget=function(){return L},this.setRenderTargetTextures=function(D,ee,se){let ce=F.get(D);ce.__autoAllocateDepthBuffer=D.resolveDepthBuffer===!1,ce.__autoAllocateDepthBuffer===!1&&(ce.__useRenderToTexture=!1),F.get(D.texture).__webglTexture=ee,F.get(D.depthTexture).__webglTexture=ce.__autoAllocateDepthBuffer?void 0:se,ce.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(D,ee){let se=F.get(D);se.__webglFramebuffer=ee,se.__useDefaultFramebuffer=ee===void 0};let sd=j.createFramebuffer();this.setRenderTarget=function(D,ee=0,se=0){L=D,M=ee,I=se;let ce=!0,ne=null,pe=!1,ye=!1;if(D){let be=F.get(D);if(be.__useDefaultFramebuffer!==void 0)w.bindFramebuffer(j.FRAMEBUFFER,null),ce=!1;else if(be.__webglFramebuffer===void 0)z.setupRenderTarget(D);else if(be.__hasExternalTextures)z.rebindTextures(D,F.get(D.texture).__webglTexture,F.get(D.depthTexture).__webglTexture);else if(D.depthBuffer){let Le=D.depthTexture;if(be.__boundDepthTexture!==Le){if(Le!==null&&F.has(Le)&&(D.width!==Le.image.width||D.height!==Le.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");z.setupDepthRenderbuffer(D)}}let Ae=D.texture;(Ae.isData3DTexture||Ae.isDataArrayTexture||Ae.isCompressedArrayTexture)&&(ye=!0);let Pe=F.get(D).__webglFramebuffer;D.isWebGLCubeRenderTarget?(ne=Array.isArray(Pe[ee])?Pe[ee][se]:Pe[ee],pe=!0):ne=D.samples>0&&z.useMultisampledRTT(D)===!1?F.get(D).__webglMultisampledFramebuffer:Array.isArray(Pe)?Pe[se]:Pe,J.copy(D.viewport),G.copy(D.scissor),te=D.scissorTest}else J.copy(de).multiplyScalar(Z).floor(),G.copy(Y).multiplyScalar(Z).floor(),te=H;if(se!==0&&(ne=sd),w.bindFramebuffer(j.FRAMEBUFFER,ne)&&ce&&w.drawBuffers(D,ne),w.viewport(J),w.scissor(G),w.setScissorTest(te),pe){let be=F.get(D.texture);j.framebufferTexture2D(j.FRAMEBUFFER,j.COLOR_ATTACHMENT0,j.TEXTURE_CUBE_MAP_POSITIVE_X+ee,be.__webglTexture,se)}else if(ye){let be=ee;for(let Ae=0;Ae<D.textures.length;Ae++){let Pe=F.get(D.textures[Ae]);j.framebufferTextureLayer(j.FRAMEBUFFER,j.COLOR_ATTACHMENT0+Ae,Pe.__webglTexture,se,be)}}else if(D!==null&&se!==0){let be=F.get(D.texture);j.framebufferTexture2D(j.FRAMEBUFFER,j.COLOR_ATTACHMENT0,j.TEXTURE_2D,be.__webglTexture,se)}P=-1},this.readRenderTargetPixels=function(D,ee,se,ce,ne,pe,ye,be=0){if(!D||!D.isWebGLRenderTarget)return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ae=F.get(D).__webglFramebuffer;if(D.isWebGLCubeRenderTarget&&ye!==void 0&&(Ae=Ae[ye]),Ae){w.bindFramebuffer(j.FRAMEBUFFER,Ae);try{let Pe=D.textures[be],Le=Pe.format,Ie=Pe.type;if(!A.textureFormatReadable(Le))return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");if(!A.textureTypeReadable(Ie))return void console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");ee>=0&&ee<=D.width-ce&&se>=0&&se<=D.height-ne&&(D.textures.length>1&&j.readBuffer(j.COLOR_ATTACHMENT0+be),j.readPixels(ee,se,ce,ne,Be.convert(Le),Be.convert(Ie),pe))}finally{let Pe=L!==null?F.get(L).__webglFramebuffer:null;w.bindFramebuffer(j.FRAMEBUFFER,Pe)}}},this.readRenderTargetPixelsAsync=async function(D,ee,se,ce,ne,pe,ye,be=0){if(!D||!D.isWebGLRenderTarget)throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ae=F.get(D).__webglFramebuffer;if(D.isWebGLCubeRenderTarget&&ye!==void 0&&(Ae=Ae[ye]),Ae){if(ee>=0&&ee<=D.width-ce&&se>=0&&se<=D.height-ne){w.bindFramebuffer(j.FRAMEBUFFER,Ae);let Pe=D.textures[be],Le=Pe.format,Ie=Pe.type;if(!A.textureFormatReadable(Le))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!A.textureTypeReadable(Ie))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ze=j.createBuffer();j.bindBuffer(j.PIXEL_PACK_BUFFER,ze),j.bufferData(j.PIXEL_PACK_BUFFER,pe.byteLength,j.STREAM_READ),D.textures.length>1&&j.readBuffer(j.COLOR_ATTACHMENT0+be),j.readPixels(ee,se,ce,ne,Be.convert(Le),Be.convert(Ie),0);let $e=L!==null?F.get(L).__webglFramebuffer:null;w.bindFramebuffer(j.FRAMEBUFFER,$e);let st=j.fenceSync(j.SYNC_GPU_COMMANDS_COMPLETE,0);return j.flush(),await Jh(j,st,4),j.bindBuffer(j.PIXEL_PACK_BUFFER,ze),j.getBufferSubData(j.PIXEL_PACK_BUFFER,0,pe),j.deleteBuffer(ze),j.deleteSync(st),pe}throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(D,ee=null,se=0){let ce=Math.pow(2,-se),ne=Math.floor(D.image.width*ce),pe=Math.floor(D.image.height*ce),ye=ee!==null?ee.x:0,be=ee!==null?ee.y:0;z.setTexture2D(D,0),j.copyTexSubImage2D(j.TEXTURE_2D,se,0,0,ye,be,ne,pe),w.unbindTexture()};let ad=j.createFramebuffer(),od=j.createFramebuffer();this.copyTextureToTexture=function(D,ee,se=null,ce=null,ne=0,pe=null){let ye,be,Ae,Pe,Le,Ie,ze,$e,st;pe===null&&(ne!==0?(Hi("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),pe=ne,ne=0):pe=0);let ot=D.isCompressedTexture?D.mipmaps[pe]:D.image;if(se!==null)ye=se.max.x-se.min.x,be=se.max.y-se.min.y,Ae=se.isBox3?se.max.z-se.min.z:1,Pe=se.min.x,Le=se.min.y,Ie=se.isBox3?se.min.z:0;else{let rn=Math.pow(2,-ne);ye=Math.floor(ot.width*rn),be=Math.floor(ot.height*rn),Ae=D.isDataArrayTexture?ot.depth:D.isData3DTexture?Math.floor(ot.depth*rn):1,Pe=0,Le=0,Ie=0}ce!==null?(ze=ce.x,$e=ce.y,st=ce.z):(ze=0,$e=0,st=0);let Qe=Be.convert(ee.format),He=Be.convert(ee.type),tt;ee.isData3DTexture?(z.setTexture3D(ee,0),tt=j.TEXTURE_3D):ee.isDataArrayTexture||ee.isCompressedArrayTexture?(z.setTexture2DArray(ee,0),tt=j.TEXTURE_2D_ARRAY):(z.setTexture2D(ee,0),tt=j.TEXTURE_2D),j.pixelStorei(j.UNPACK_FLIP_Y_WEBGL,ee.flipY),j.pixelStorei(j.UNPACK_PREMULTIPLY_ALPHA_WEBGL,ee.premultiplyAlpha),j.pixelStorei(j.UNPACK_ALIGNMENT,ee.unpackAlignment);let vt=j.getParameter(j.UNPACK_ROW_LENGTH),ke=j.getParameter(j.UNPACK_IMAGE_HEIGHT),Ue=j.getParameter(j.UNPACK_SKIP_PIXELS),Yt=j.getParameter(j.UNPACK_SKIP_ROWS),ao=j.getParameter(j.UNPACK_SKIP_IMAGES);j.pixelStorei(j.UNPACK_ROW_LENGTH,ot.width),j.pixelStorei(j.UNPACK_IMAGE_HEIGHT,ot.height),j.pixelStorei(j.UNPACK_SKIP_PIXELS,Pe),j.pixelStorei(j.UNPACK_SKIP_ROWS,Le),j.pixelStorei(j.UNPACK_SKIP_IMAGES,Ie);let hs=D.isDataArrayTexture||D.isData3DTexture,Fn=ee.isDataArrayTexture||ee.isData3DTexture;if(D.isDepthTexture){let rn=F.get(D),Ci=F.get(ee),Sn=F.get(rn.__renderTarget),oo=F.get(Ci.__renderTarget);w.bindFramebuffer(j.READ_FRAMEBUFFER,Sn.__webglFramebuffer),w.bindFramebuffer(j.DRAW_FRAMEBUFFER,oo.__webglFramebuffer);for(let Ri=0;Ri<Ae;Ri++)hs&&(j.framebufferTextureLayer(j.READ_FRAMEBUFFER,j.COLOR_ATTACHMENT0,F.get(D).__webglTexture,ne,Ie+Ri),j.framebufferTextureLayer(j.DRAW_FRAMEBUFFER,j.COLOR_ATTACHMENT0,F.get(ee).__webglTexture,pe,st+Ri)),j.blitFramebuffer(Pe,Le,ye,be,ze,$e,ye,be,j.DEPTH_BUFFER_BIT,j.NEAREST);w.bindFramebuffer(j.READ_FRAMEBUFFER,null),w.bindFramebuffer(j.DRAW_FRAMEBUFFER,null)}else if(ne!==0||D.isRenderTargetTexture||F.has(D)){let rn=F.get(D),Ci=F.get(ee);w.bindFramebuffer(j.READ_FRAMEBUFFER,ad),w.bindFramebuffer(j.DRAW_FRAMEBUFFER,od);for(let Sn=0;Sn<Ae;Sn++)hs?j.framebufferTextureLayer(j.READ_FRAMEBUFFER,j.COLOR_ATTACHMENT0,rn.__webglTexture,ne,Ie+Sn):j.framebufferTexture2D(j.READ_FRAMEBUFFER,j.COLOR_ATTACHMENT0,j.TEXTURE_2D,rn.__webglTexture,ne),Fn?j.framebufferTextureLayer(j.DRAW_FRAMEBUFFER,j.COLOR_ATTACHMENT0,Ci.__webglTexture,pe,st+Sn):j.framebufferTexture2D(j.DRAW_FRAMEBUFFER,j.COLOR_ATTACHMENT0,j.TEXTURE_2D,Ci.__webglTexture,pe),ne!==0?j.blitFramebuffer(Pe,Le,ye,be,ze,$e,ye,be,j.COLOR_BUFFER_BIT,j.NEAREST):Fn?j.copyTexSubImage3D(tt,pe,ze,$e,st+Sn,Pe,Le,ye,be):j.copyTexSubImage2D(tt,pe,ze,$e,Pe,Le,ye,be);w.bindFramebuffer(j.READ_FRAMEBUFFER,null),w.bindFramebuffer(j.DRAW_FRAMEBUFFER,null)}else Fn?D.isDataTexture||D.isData3DTexture?j.texSubImage3D(tt,pe,ze,$e,st,ye,be,Ae,Qe,He,ot.data):ee.isCompressedArrayTexture?j.compressedTexSubImage3D(tt,pe,ze,$e,st,ye,be,Ae,Qe,ot.data):j.texSubImage3D(tt,pe,ze,$e,st,ye,be,Ae,Qe,He,ot):D.isDataTexture?j.texSubImage2D(j.TEXTURE_2D,pe,ze,$e,ye,be,Qe,He,ot.data):D.isCompressedTexture?j.compressedTexSubImage2D(j.TEXTURE_2D,pe,ze,$e,ot.width,ot.height,Qe,ot.data):j.texSubImage2D(j.TEXTURE_2D,pe,ze,$e,ye,be,Qe,He,ot);j.pixelStorei(j.UNPACK_ROW_LENGTH,vt),j.pixelStorei(j.UNPACK_IMAGE_HEIGHT,ke),j.pixelStorei(j.UNPACK_SKIP_PIXELS,Ue),j.pixelStorei(j.UNPACK_SKIP_ROWS,Yt),j.pixelStorei(j.UNPACK_SKIP_IMAGES,ao),pe===0&&ee.generateMipmaps&&j.generateMipmap(tt),w.unbindTexture()},this.initRenderTarget=function(D){F.get(D).__webglFramebuffer===void 0&&z.setupRenderTarget(D)},this.initTexture=function(D){D.isCubeTexture?z.setTextureCube(D,0):D.isData3DTexture?z.setTexture3D(D,0):D.isDataArrayTexture||D.isCompressedArrayTexture?z.setTexture2DArray(D,0):z.setTexture2D(D,0),w.unbindTexture()},this.resetState=function(){M=0,I=0,L=null,w.reset(),qt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return In}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Xe._getDrawingBufferColorSpace(e),t.unpackColorSpace=Xe._getUnpackColorSpace()}};var Ht=(i,e,t)=>Math.max(e,Math.min(t,i)),pt=(i,e,t)=>i+(e-i)*t;function Ei(i,e,t){let n=Ht((t-i)/(e-i),0,1);return n*n*(3-2*n)}function xt(i){let e=i>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var Rf={hut:{id:"hut",x:-12,z:-34,y:1.51,w:4.8,d:4,unlock:0},library:{id:"library",x:15,z:-64,y:1.62,w:4.8,d:4,unlock:1e3}},Ev=Object.values(Rf);var Re=Math.PI*2,oc={},Pf=new wt,cr=new U,ns=new wt,Iu=new U(0,1,0),If=new Et,Lu=new Ne,Lf=new U,Df=new U,Pv=new U,lc=new Map;function $n(i){return i&&i.isColor?i:(lc.has(i)||lc.set(i,new Ce(i)),lc.get(i))}function De(i,e,t){return $n(i).clone().lerp($n(e),t)}function Nn(i,e){return $n(i).clone().multiplyScalar(e)}function cc(i,e=6,t=1){let n=i+":"+e+":"+t;if(!oc[n]){let r=i==="box"?new Dn(1,1,1):i==="lump"?new $i(1,0):i==="round"?new Yi(1,0):new ui(t,1,1,e);oc[n]=(r.index?r.toNonIndexed():r).getAttribute("position").array}return oc[n]}var Ct=class{constructor(e=42){this.p=[],this.c=[],this.w=[],this.rand=xt(e)}vertex(e,t,n,r,s=0){this.p.push(e,t,n),this.c.push(r.r,r.g,r.b),this.w.push(s)}tri(e,t,n,r,s=0){let o=$n(r);return this.vertex(e[0],e[1],e[2],o),this.vertex(t[0],t[1],t[2],o),this.vertex(n[0],n[1],n[2],o,s),this}quad(e,t,n,r,s){return this.tri(e,t,n,s),this.tri(e,n,r,s),this}add(e,t,n,r,s,o,l,c,a,h=0,d=0){let u=$n(c),p=a?a.isQuaternion?a:ns.setFromEuler(If.set(a[0],a[1],a[2])):Pf;Lu.compose(Lf.set(t,n,r),p,Df.set(s,o,l));let m=Lu.elements,v=1;for(let f=0;f<e.length;f+=3){let g=e[f],x=e[f+1],y=e[f+2];f%9===0&&d&&(v=1+d*(this.rand()-.5)),this.p.push(m[0]*g+m[4]*x+m[8]*y+t,m[1]*g+m[5]*x+m[9]*y+n,m[2]*g+m[6]*x+m[10]*y+r),this.c.push(u.r*v,u.g*v,u.b*v),this.w.push(h)}return this}box(e,t,n,r,s,o,l,c){return this.add(cc("box"),e,t,n,r,s,o,l,c)}ell(e,t,n,r,s,o,l,c,a=0,h=!1){return this.add(cc(h?"round":"lump"),e,t,n,r,s,o,l,c,a,.105)}tube(e,t,n,r,s,o,l,c=7,a,h=0){return r<1e-5?this:this.add(cc("tube",c,Math.round(o/r*40)/40),e,t,n,r,s,r,l,a,h,.06)}taperDown(e,t,n,r,s,o,l,c=7,a,h=0){return this.tube(e,t,n,o,s,r,l,c,a,h)}branch(e,t,n,r,s,o=6,l=0){cr.set(t[0]-e[0],t[1]-e[1],t[2]-e[2]);let c=cr.length();return c<1e-5?this:(ns.setFromUnitVectors(Iu,cr.normalize()),this.tube((e[0]+t[0])/2,(e[1]+t[1])/2,(e[2]+t[2])/2,n,c,r,s,o,ns,l))}beam(e,t,n,r,s){cr.set(t[0]-e[0],t[1]-e[1],t[2]-e[2]);let o=cr.length();return ns.setFromUnitVectors(Iu,cr.normalize()),this.box((e[0]+t[0])/2,(e[1]+t[1])/2,(e[2]+t[2])/2,n,o,r,s,ns)}geometry(){let e=new je;return e.setAttribute("position",new Se(this.p,3)),e.setAttribute("color",new Se(this.c,3)),e.setAttribute("sway",new Se(this.w,1)),e.computeVertexNormals(),e.computeBoundingSphere(),e}mesh(e,t,n=!0,r=!0){if(!this.p.length)return null;let s=new qe(this.geometry(),t);return s.castShadow=n,s.receiveShadow=r,e.add(s),s}};var Uu="\u300A\u516D\u7956\u5927\u5E08\u6CD5\u5B9D\u575B\u7ECF\u300B\xB7 \u822C\u82E5\u54C1\u7B2C\u4E8C \xB7 \u5B97\u5B9D\u672C\uFF08T48 no. 2008\uFF0C\u7B80\u4F53\u5206\u53E5\uFF09",hc=Object.freeze(["\u8BF4\u901A\u53CA\u5FC3\u901A\uFF0C\u5982\u65E5\u5904\u865A\u7A7A\u3002","\u552F\u4F20\u89C1\u6027\u6CD5\uFF0C\u51FA\u4E16\u7834\u90AA\u5B97\u3002","\u6CD5\u5373\u65E0\u987F\u6E10\uFF0C\u8FF7\u609F\u6709\u8FDF\u75BE\u3002","\u53EA\u6B64\u89C1\u6027\u95E8\uFF0C\u611A\u4EBA\u4E0D\u53EF\u6089\u3002","\u8BF4\u5373\u867D\u4E07\u822C\uFF0C\u5408\u7406\u8FD8\u5F52\u4E00\u3002","\u70E6\u607C\u6697\u5B85\u4E2D\uFF0C\u5E38\u987B\u751F\u6167\u65E5\u3002","\u90AA\u6765\u70E6\u607C\u81F3\uFF0C\u6B63\u6765\u70E6\u607C\u9664\u3002","\u90AA\u6B63\u4FF1\u4E0D\u7528\uFF0C\u6E05\u51C0\u81F3\u65E0\u4F59\u3002","\u83E9\u63D0\u672C\u81EA\u6027\uFF0C\u8D77\u5FC3\u5373\u662F\u5984\u3002","\u51C0\u5FC3\u5728\u5984\u4E2D\uFF0C\u4F46\u6B63\u65E0\u4E09\u969C\u3002","\u4E16\u4EBA\u82E5\u4FEE\u9053\uFF0C\u4E00\u5207\u5C3D\u4E0D\u59A8\u3002","\u5E38\u81EA\u89C1\u5DF1\u8FC7\uFF0C\u4E0E\u9053\u5373\u76F8\u5F53\u3002","\u8272\u7C7B\u81EA\u6709\u9053\uFF0C\u5404\u4E0D\u76F8\u59A8\u607C\u3002","\u79BB\u9053\u522B\u89C5\u9053\uFF0C\u7EC8\u8EAB\u4E0D\u89C1\u9053\u3002","\u6CE2\u6CE2\u5EA6\u4E00\u751F\uFF0C\u5230\u5934\u8FD8\u81EA\u61CA\u3002","\u6B32\u5F97\u89C1\u771F\u9053\uFF0C\u884C\u6B63\u5373\u662F\u9053\u3002","\u81EA\u82E5\u65E0\u9053\u5FC3\uFF0C\u6697\u884C\u4E0D\u89C1\u9053\u3002","\u82E5\u771F\u4FEE\u9053\u4EBA\uFF0C\u4E0D\u89C1\u4E16\u95F4\u8FC7\u3002","\u82E5\u89C1\u4ED6\u4EBA\u975E\uFF0C\u81EA\u975E\u5374\u662F\u5DE6\u3002","\u4ED6\u975E\u6211\u4E0D\u975E\uFF0C\u6211\u975E\u81EA\u6709\u8FC7\u3002","\u4F46\u81EA\u5374\u975E\u5FC3\uFF0C\u6253\u9664\u70E6\u607C\u7834\u3002","\u618E\u7231\u4E0D\u5173\u5FC3\uFF0C\u957F\u4F38\u4E24\u811A\u5367\u3002","\u6B32\u62DF\u5316\u4ED6\u4EBA\uFF0C\u81EA\u987B\u6709\u65B9\u4FBF\u3002","\u52FF\u4EE4\u5F7C\u6709\u7591\uFF0C\u5373\u662F\u81EA\u6027\u73B0\u3002","\u4F5B\u6CD5\u5728\u4E16\u95F4\uFF0C\u4E0D\u79BB\u4E16\u95F4\u89C9\u3002","\u79BB\u4E16\u89C5\u83E9\u63D0\uFF0C\u6070\u5982\u6C42\u5154\u89D2\u3002","\u6B63\u89C1\u540D\u51FA\u4E16\uFF0C\u90AA\u89C1\u662F\u4E16\u95F4\u3002","\u90AA\u6B63\u5C3D\u6253\u5374\uFF0C\u83E9\u63D0\u6027\u5B9B\u7136\u3002","\u6B64\u9882\u662F\u987F\u6559\uFF0C\u4EA6\u540D\u5927\u6CD5\u8239\u3002","\u8FF7\u95FB\u7ECF\u7D2F\u52AB\uFF0C\u609F\u5219\u5239\u90A3\u95F4\u3002"]),yn={x:-10.94,y:1.69,z:-4.04,yaw:1.17,w:6.25,h:2.466},Nu=i=>31.5-i,uc=34,Uf=i=>[...hc[i]].filter(e=>e!=="\uFF0C"&&e!=="\u3002"),Nf="#f6d798",Ff="#25423e";function Du(i,e){i.beginPath(),e.forEach(([t,n],r)=>r?i.lineTo(t,n):i.moveTo(t,n)),i.stroke()}function Fu(i,e){let t=document.createElement("canvas");t.width=e?2720:1088,t.height=e?1072:429;let n=t.getContext("2d");n.scale(t.width/2720,t.height/1072);let r=xt(71529),s=n.createLinearGradient(0,0,230,1072);s.addColorStop(0,i?"#101824":"#182f36"),s.addColorStop(.34,i?"#142630":"#2a4748"),s.addColorStop(.78,i?"#19313a":"#2e5050"),s.addColorStop(1,"#172f33"),n.fillStyle=s,n.fillRect(0,0,2720,1072);for(let c=0;c<20;c++){let a=120+2460*r(),h=1072*r(),d=n.createRadialGradient(a,h,1,a,h,80+560*r());d.addColorStop(0,c%2?"#bdd5c412":"#120e1816"),d.addColorStop(1,"#19373c00"),n.fillStyle=d,n.fillRect(0,0,2720,1072)}for(let c=0;c<(e?4300:810);c++)n.fillStyle=c%2?"#cee5d11b":"#08090a20",n.fillRect(2720*r(),1072*r(),r()*6,1+r()*1.8);for(let c=0;c<3;c++){n.fillStyle=["#99baaa26","#96b7a428","#15292474"][c],n.beginPath(),n.moveTo(0,1072);for(let a=0;a<=2722;a+=5)n.lineTo(a,934+c*38+45*Math.cos(.007*a-c*8)+17*Math.sin(.026*a+c*.4)+r()*10);n.lineTo(2720,1072),n.closePath(),n.fill()}for(let c of[16,28])n.strokeStyle=c===16?"#ddbc75":"#c19659",n.lineWidth=c===16?3:1.5,n.strokeRect(c,c,2720-2*c,1072-2*c);for(let c of[-1,1])for(let a of[-1,1])n.save(),n.translate(c<0?0:2720,a<0?0:1072),n.scale(-c,-a),n.lineWidth=3,n.strokeStyle="#f7d896",Du(n,[[28,125],[60,125],[60,79],[28,79],[28,102],[92,102],[92,52],[43,52],[43,28],[134,28]]),n.restore();for(let c=0;c<2;c++){let a=c?350:2370,h=n.createRadialGradient(a,660,0,a,660,480);h.addColorStop(0,i?"#e58d2933":"#bf93511f"),h.addColorStop(1,"#d4a85900"),n.fillStyle=h,n.fillRect(0,0,2720,1072)}for(let c=0;c<=30;c++)n.strokeStyle=c%2?"#f3d3901a":"#f3d39038",n.lineWidth=c%2?1:1.8,Du(n,[[160+c*80,112],[160+c*80,947]]);n.textAlign="center",n.textBaseline="middle";let o=(c,a,h,d,u=Nf,p=!1)=>{n.font=(p?"bold ":"")+d+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif',n.fillStyle="#0c191c",n.fillText(c,a+1.5,h-2.4),n.fillStyle=u,n.fillText(c,a,h)};for(let c=0;c<30;c++){let a=Nu(c)*80;Uf(c).forEach((d,u)=>o(d,a,159+79*u+(u>=5?40:0),67,i?"#ffdf97":"#ffe9b1",!0)),n.fillStyle="#cd9453",n.beginPath(),n.arc(a,535,3.2,0,Re),n.fill()}[..."\u822C\u82E5\u54C1"].forEach((c,a)=>o(c,2620,162+a*59,48,"#e4c58e")),[..."\u65E0\u76F8\u9882"].forEach((c,a)=>o(c,2620,430+a*116,91,"#ffdf93",!0)),[..."\u516D\u7956\u6CD5\u5B9D\u575B\u7ECF"].forEach((c,a)=>o(c,95,348+a*61,45,"#e9d0a0")),n.fillStyle="#bd4933",n.fillRect(65,828,70,101),n.strokeStyle="#f2bf87",n.strokeRect(68,831,64,95),n.fillStyle="#ffe6c0",n.font="bold 40px KaiTi,STKaiti,serif",n.fillText("\u677E",100,861),n.fillText("\u6708",100,904);let l=new kt(t);return l.colorSpace=nt,l.anisotropy=4,l}function dc(i,e){if(!i.wall||!e||i.wall.userData.sharp)return;let t=i.wall,n=t.material.map;t.material.map=Fu(t.userData.night,!0),t.userData.sharp=!0,n.dispose()}function Ja(i,e,t=!1){if(!i?.highlight)return;let n=i.highlight;n.visible=Number.isInteger(e)&&e>=0&&e<30,n.visible&&(n.position.x=(Nu(e)/uc-.5)*yn.w,n.material.blending=t?vi:Vt,n.material.opacity=t?1:.34,n.material.color.set(t?"#965338":"#ffaf39"))}function Ou(i,e,t){if(!i?.wall)return null;let n=e.intersectObject(i.wall,!1)[0];if(!n||!n.uv)return null;let r=31-Math.floor(n.uv.x*uc);return t&&r>=0&&r<30?"verse:"+r:"wall"}function Bu(i,e,t){let{x:n,y:r,z:s,yaw:o,w:l,h:c}=yn,a=new Ot,h=new Ct(7821),d=new Ct(921);a.name="PrajnaCourt",a.position.set(n,0,s),a.rotation.y=o;let u="#c28f46",p="#aaa190",m="#294551",v="#733425";h.box(0,.13,0,l+.91,.37,1.15,"#635e54"),h.box(0,.319,0,l+.75,.125,.83,p),h.box(0,r,-.078,l+.6,c+.3,.47,"#d7c8aa"),h.box(0,r,.144,l+.23,c+.17,.104,"#a48347"),h.box(0,r,.193,l+.18,c+.129,.053,Ff),h.box(0,r+c*.5+.154,0,l+.82,.16,.65,v);let f=new qe(new ht(l,c),new at({map:Fu(e,!1),toneMapped:!1}));f.name="PrajnaInscription",f.position.set(0,r,.224),f.userData.night=e,a.add(f),i.wall=f;let g=new qe(new ht(l/uc*.965,c*.795),new at({color:"#ffaf39",transparent:!0,opacity:.34,depthWrite:!1,blending:Vt,toneMapped:!1}));g.position.set(0,r,.228),g.visible=!1,a.add(g),i.highlight=g;let x=c/2+r+.29;for(let S of[-1,1]){let R=S*(l/2+.294);h.box(R,1.63,0,.277,3.01,.55,v);for(let P of[.32,.59,2.846,3])h.box(R,P,0,.346,.108,.625,P===.32?p:u);h.box(R,1.722,.28,.028,2.16,.022,u),h.box(R,.385,0,.519,.41,.76,"#847869"),h.box(R,3.136,0,.631,.21,.845,m);let M=R+S*.36;h.tube(M,.658,.375,.104,1.392,.068,"#4e4538",8),h.tube(M,1.374,.375,.218,.1,.212,u,8),d.tube(M,1.6,.375,.146,.384,.16,e?"#ffd075":"#ffebb1",8),h.tube(M,1.88,.375,.308,.21,.047,m,8),h.ell(M,2.023,.375,.054,.103,.054,u);for(let P=0;P<4;P++)h.tube(M+.16*Math.cos(P*Re/4),1.617,.375+.16*Math.sin(P*Re/4),.018,.46,.018,v,4);i.glows.push([n+M*Math.cos(o)+.375*Math.sin(o),1.6,s-M*Math.sin(o)+.375*Math.cos(o),1.1]);let I=(P,X)=>[P*(l/2+.62),x+.35*(1-X)+Math.pow(P,6)*(.176+X*.14),S*X*.7],L=t?32:58;for(let P=0;P<L;P++){let X=P/L*2-1,J=(P+1)/L*2-1;h.quad(I(X,0),I(X,1),I(J,1),I(J,0),Nn(m,1+.13*(P%2))),h.branch(I(X,0),I(X,1),.049,.055,"#456271",5),h.beam(I(X,1),I(J,1),.106,.115,m)}}h.box(0,x+.388,0,l+1.24,.136,.135,m);for(let S of[-1,1]){let R=S*(l/2+.619);h.ell(R,x+.525,0,.144,.18,.117,m),h.ell(R,x+.703,0,.065,.073,.065,u)}let y=h.mesh(a,new Xt({vertexColors:!0,side:rt}),!t,!0);y.name="PrajnaScreen",d.mesh(a,new at({vertexColors:!0}),!1,!1),i.scene.add(a),a.updateMatrixWorld(!0),i.anchors.court=[-5.74,1.57,-.43,1.41]}var zu="\u300A\u4F20\u4E60\u5F55\u300B\u5377\u4E2D \xB7 \u7B54\u9646\u539F\u9759\u4E66\uFF08\u53C8\uFF09",Qn=["\u4E50\u662F\u5FC3\u4E4B\u672C\u4F53\uFF0C\u867D\u4E0D\u540C\u4E8E\u4E03\u60C5\u4E4B\u4E50\uFF0C\u800C\u4EA6\u4E0D\u5916\u4E8E\u4E03\u60C5\u4E4B\u4E50\u3002","\u867D\u5219\u5723\u8D24\u522B\u6709\u771F\u4E50\uFF0C\u800C\u4EA6\u5E38\u4EBA\u4E4B\u6240\u540C\u6709\uFF0C","\u4F46\u5E38\u4EBA\u6709\u4E4B\u800C\u4E0D\u81EA\u77E5\uFF0C\u53CD\u81EA\u6C42\u8BB8\u591A\u5FE7\u82E6\uFF0C\u81EA\u52A0\u8FF7\u5F03\u3002","\u867D\u5728\u5FE7\u82E6\u8FF7\u5F03\u4E4B\u4E2D\uFF0C\u800C\u6B64\u4E50\u53C8\u672A\u5C1D\u4E0D\u5B58\uFF0C","\u4F46\u4E00\u5FF5\u5F00\u660E\uFF0C\u53CD\u8EAB\u800C\u8BDA\uFF0C\u5219\u5373\u6B64\u800C\u5728\u77E3\u3002","\u6BCF\u4E0E\u539F\u9759\u8BBA\uFF0C\u65E0\u975E\u6B64\u610F\uFF0C\u800C\u539F\u9759\u5C1A\u6709\u201C\u4F55\u9053\u53EF\u5F97\u201D\u4E4B\u95EE\uFF0C","\u662F\u72B9\u672A\u514D\u4E8E\u9A91\u9A74\u89C5\u9A74\u4E4B\u853D\u4E5F\u3002"],ku=["Joy is the very nature of the heart. It differs from joy as one of the seven emotions, yet is never apart from it.","Even the distinctive joy of the sages belongs to ordinary people too.","We possess it unawares. We go in search of worries and troubles, bewildering ourselves and setting joy aside.","Even in the midst of worry, confusion and neglect, this joy has never been absent.","When a single thought grows clear and we turn inward in sincerity, joy is here, in this very moment.","This is what I have always meant in speaking with you, Yuanjing. Yet you still ask how this joy can be attained.","That is rather like searching for a donkey while riding on its back."],hr=[[],[],[{zh:"\u7136\u800C\uFF0C\u4E00\u5207\u5353\u8D8A\u4E4B\u4E8B\uFF0C\u7686\u5982\u5176\u7F55\u89C1\u4E00\u822C\u8270\u96BE\u3002",en:"But all things excellent are as difficult as they are rare.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u4E94\u90E8 \xB7 \u547D\u9898\u56DB\u5341\u4E8C\u9644\u91CA",sourceEn:"Ethics \xB7 V, 42, Note",folio:"V \xB7 XLII"},{zh:"\u4E07\u7269\u5C31\u5176\u81EA\u8EAB\u800C\u8A00\uFF0C\u90FD\u529B\u6C42\u7EF4\u6301\u81EA\u8EAB\u7684\u5B58\u5728\u3002",en:"Everything, in so far as it is in itself, endeavours to persist in its own being.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u4E09\u90E8 \xB7 \u547D\u9898\u516D",sourceEn:"Ethics \xB7 III, 6",folio:"III \xB7 VI"},{zh:"\u81EA\u7531\u7684\u4EBA\u6700\u5C11\u60F3\u5230\u6B7B\u3002\u4ED6\u7684\u667A\u6167\u5728\u4E8E\u6C89\u601D\u751F\u547D\uFF0C\u800C\u975E\u6B7B\u4EA1\u3002",en:"A free man thinks of death least of all things; and his wisdom is a meditation not of death but of life.",source:"\u300A\u4F26\u7406\u5B66\u300B\u7B2C\u56DB\u90E8 \xB7 \u547D\u9898\u516D\u5341\u4E03",sourceEn:"Ethics \xB7 IV, 67",folio:"IV \xB7 LXVII"}],[{zh:"\u4E16\u4E0A\u53EF\u6709\u4E00\u79CD\u77E5\u8BC6\uFF0C\u786E\u51FF\u5230\u4EFB\u4F55\u7406\u6027\u7684\u4EBA\u90FD\u65E0\u6CD5\u6000\u7591\uFF1F",en:"Is there any knowledge in the world which is so certain that no reasonable man could doubt it?",source:"\u300A\u54F2\u5B66\u95EE\u9898\u300B\u7B2C\u4E00\u7AE0 \xB7 \u8868\u8C61\u4E0E\u5B9E\u5728",sourceEn:"The Problems of Philosophy \xB7 I",folio:"I / 1912"},{zh:"\u54F2\u5B66\u7684\u4EF7\u503C\uFF0C\u5176\u5B9E\u5927\u534A\u5C31\u5728\u5B83\u7684\u4E0D\u786E\u5B9A\u6027\u4E4B\u4E2D\u3002",en:"The value of philosophy is, in fact, to be sought largely in its very uncertainty.",source:"\u300A\u54F2\u5B66\u95EE\u9898\u300B\u7B2C\u5341\u4E94\u7AE0 \xB7 \u54F2\u5B66\u7684\u4EF7\u503C",sourceEn:"The Problems of Philosophy \xB7 XV",folio:"XV / 1912"},{zh:"\u82E5\u80FD\u6070\u5F53\u5730\u770B\u5F85\u6570\u5B66\uFF0C\u4FBF\u4F1A\u53D1\u73B0\u5B83\u65E2\u6709\u771F\u7406\uFF0C\u4E5F\u6709\u81F3\u9AD8\u7684\u7F8E\u2026\u2026",en:"Mathematics, rightly viewed, possesses not only truth, but supreme beauty\u2026",source:"\u300A\u795E\u79D8\u4E3B\u4E49\u4E0E\u903B\u8F91\u300B\xB7 \u3008\u6570\u5B66\u7814\u7A76\u3009\u8282\u9009",sourceEn:"Mysticism and Logic \xB7 The Study of Mathematics (excerpt)",folio:"MATH / IV"}]];var Mn=Object.freeze({x:-6.37,y:1.53,z:-2.3,yaw:.68,w:4.26,h:2.537}),rs=Object.freeze({x:0,y:.553,z:.28,w:.421,h:.322}),ss=Object.freeze({x:0,y:.557,z:.307,w:.394,h:.424}),zv=Object.freeze({x:73.49,z:-76.34,yaw:.145,scale:.61}),is=Math.PI;function Ka(i,e,t,n,r,s,o){let l=document.createElement("canvas");l.width=s,l.height=o,r(l.getContext("2d"),s,o);let c=new kt(l);c.colorSpace=nt,c.anisotropy=4;let a=new qe(new ht(e,t),new at({map:c,toneMapped:!1}));return a.name=n,a.userData.ownMaterial=!0,a.userData.noOcclude=!0,i.add(a),a}function It(i,e,t,n,r){i.beginPath(),i.moveTo(e,t),i.lineTo(n,r),i.stroke()}function $a(i,e,t,n){i.save(),i.translate(e,t),i.scale(n,n),i.rotate(.19),i.strokeStyle="#426c5863",i.fillStyle="#446c5549";for(let r=0;r<6;r++){let s=-113*r;i.lineWidth=12-r,i.lineCap="round",It(i,0,s,0,s-104),i.lineWidth=5,It(i,-7,s-107,7,s-107);let o=r%2?-1:1;i.lineWidth=2,i.beginPath(),i.moveTo(0,s-3),i.quadraticCurveTo(o*26,s-45,o*104,s-87),i.stroke();for(let l=0;l<6;l++)i.save(),i.translate(o*(44+l*10),s-48-l*6),i.rotate(o*(.28+l*.38)),i.beginPath(),i.moveTo(0,0),i.quadraticCurveTo(14,-42,-3,-100+l*4),i.quadraticCurveTo(-13,-40,0,0),i.fill(),i.restore()}i.restore()}var Gu=Qn.map(i=>[...i].filter(e=>!/[\s，。“”]/u.test(e)));function Vu(i,e,t,n){i.save(),i.scale(e/2016,t/1200);let r=i.createLinearGradient(110,0,1680,1200);r.addColorStop(0,n?"#968b69":"#cec6a1"),r.addColorStop(.44,n?"#ddd09e":"#f6e7be"),r.addColorStop(1,n?"#a69e77":"#c6c9a1"),i.fillStyle=r,i.fillRect(0,0,2016,1200);let s=xt(1874);for(let l=0;l<2860;l++)i.fillStyle=l%2?"#4b614022":"#faf5c54a",i.fillRect(2016*s(),1200*s(),s()*6,s()*3.2);$a(i,88,1332,.92),$a(i,2034,640,-.71),i.strokeStyle="#586949",i.lineWidth=4,i.strokeRect(23,23,1970,1154),i.lineWidth=1.3,i.strokeRect(35,35,1946,1130),i.textAlign="center",i.textBaseline="middle";let o=(l,c,a,h,d=!1)=>{i.font=(d?"bold ":"")+h+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif',i.fillStyle="#fbefd2",i.fillText(l,c+1.7,a+2),i.fillStyle="#273b33",i.fillText(l,c,a)};[..."\u4E50\u662F\u5FC3\u4E4B\u672C\u4F53"].forEach((l,c)=>o(l,1877,158+c*134,111,!0));for(let l=0;l<7;l++){let c=1646-l*226,a=Gu[l],h=Math.ceil(a.length/2);i.strokeStyle="#29493355",i.lineWidth=1.1,It(i,c+113,76,c+113,1119),a.forEach((d,u)=>{let p=u>=h?1:0;o(d,c+(p?-47:47),140+(u-p*h)*84,74,!0)}),i.fillStyle="#984832",i.beginPath(),i.arc(c-47,140+(a.length-h-1)*84+58,5,0,Re),i.fill()}i.strokeStyle="#636e59",It(i,177,76,177,1119),[..."\u7B54\u9646\u539F\u9759\u4E66"].forEach((l,c)=>o(l,103,117+68*c,56)),[..."\u738B\u9633\u660E"].forEach((l,c)=>o(l,103,544+68*c,56)),i.fillStyle="#a34430",i.fillRect(1840,944,81,126),i.strokeStyle="#f8e0b7",i.lineWidth=1.8,i.strokeRect(1845,949,71,116),i.fillStyle="#f8e0b7",i.font="bold 46px KaiTi,serif",i.fillText("\u7AF9",1881,985),i.fillText("\u5F71",1881,1034),i.restore()}function Of(i,e=!1,t=!1,n=!1){let{w:r,h:s,y:o}=Mn,l=new Ot,c=new Ct(51984),a=xt(1843);l.name="BambooJoyStone",i.add(l);let h="#6a7866",d="#526152",u="#5d7a48",p="#cfb27e";c.box(0,.021,0,r+.71,.425,1.02,d),c.box(0,.174,0,r+.52,.15,.82,h),c.box(0,o,-.07,r+.21,s+.15,.429,h),c.box(0,o,.156,r+.08,s+.08,.049,p),c.box(0,o+s/2+.073,-.052,r+.334,.131,.651,d);for(let f=0;f<19;f++)c.ell((a()-.5)*(r+.18),o+s/2+.133,-.04+a()*.14,a()*.36+.065,.064,.135,De("#5d723c","#94aa65",a()),[0,a()*.65,.03]);for(let f of[-1,1])for(let g=0;g<8;g++){let x=.11+a()*.24;c.ell(f*(r*.44+a()*.66),.068,.47+a()*.28,x,x*1.13,x*.79,De(d,u,a()),[0,a()*3,a()*.3])}let m=c.mesh(l,new Xt({vertexColors:!0,side:rt}),!t,!0);m.userData.ownMaterial=!0,m.userData.noOcclude=!0;let v=Ka(l,r,s,"YangmingInscription",(f,g,x)=>Vu(f,g,x,e),n?756:1008,n?450:600);return v.position.set(0,o,.184),{frame:l,slab:v,night:e}}function Hu(i,e,t,n,r){let{x:s,y:o,z:l,w:c,h:a,yaw:h}=Mn,d=i.stele=Of(i.scene,n,r);d.frame.position.set(s,0,l),d.frame.rotation.y=h,d.frame.updateMatrixWorld(!0);let u=d.highlight=new qe(new ht(220/2016*c,.884*a),new at({color:"#ae642c",transparent:!0,opacity:.175,depthWrite:!1,toneMapped:!1}));u.name="JoySelection",d.frame.add(u),u.position.set(0,o,.193),u.visible=!1;let p=xt(97721),m=(v,f,g)=>[s+v*Math.cos(h)+g*Math.sin(h),f,l-v*Math.sin(h)+g*Math.cos(h)];for(let v=0;v<(r?20:36);v++){let f=(p()-.5)*8.3,g=-.8-2*p(),x=4+5*p(),y=(p()-.5)*2,S=De("#3e5c41","#738d47",p());for(let R=0;R<8;R++){let M=R/8,I=m(f+M*y,M*x-.3,g),L=m(f+(M+.125)*y,(M+.125)*x-.3,g);if(e.branch(I,L,.074-.024*M,.065-.03*M,S,6),e.tube(L[0],L[1],L[2],.091-.024*M,.057,.086-.024*M,"#a4ad66",6),L[1]<2.93)continue;let P=p()>.5?1:-1,X=f+(M+.125)*y,J=m(X+P*1.15,L[1]+.29,g+.21);e.branch(L,J,.019,.01,S,4);for(let G=0;G<7;G++){let te=.34+G*.106,O=X+P*te*1.15,N=L[1]+.29*te,B=m(O,N,g+te*.21),q=m(O+P*(.18+p()*.34),N+(G%2?.22:-.23),g+te*.21+p()*.25);e.tri(B,m(O+P*.135,N+.074,g+te*.21-.082),q,De("#3e6846","#aac269",p()))}}}for(let v of[-1,1]){let[f,,g]=m(v*2.765,0,.6);e.tube(f,.45,g,.143,1.22,.086,"#8c8b75",7),e.tube(f,.891,g,.31,.162,.23,"#697463",7),t.tube(f,1.174,g,.148,.425,.159,n?"#ffd278":"#f7dfac",7),e.tube(f,1.533,g,.39,.276,.05,"#344641",7),i.glows.push([f,1.174,g,n?1.82:.87])}for(let v=0;v<9;v++){let f=v/8;e.ell(-1.33+f*(s+3.04),.071,-1-.45*f+.22*Math.sin(f*is),.398,.089,.335,De("#7e907a","#afae8f",p()),[.02,f,.04])}}function Qa(i,e=-1,t=!1){let n=i?.stele;if(!n)return;if(!n.sharp&&e>=0){let s=n.slab.material.map;s.image.width=2016,s.image.height=1200,Vu(s.image.getContext("2d"),2016,1200,n.night),n.slab.material.map=new kt(s.image),n.slab.material.map.colorSpace=nt,n.slab.material.map.anisotropy=4,n.sharp=!0,s.dispose()}let r=n.highlight;r.visible=e>=0&&e<Qn.length,r.visible&&(r.position.x=((1646-e*226)/2016-.5)*Mn.w,r.material.opacity=t?1:.17,r.material.color.set(t?"#426348":"#c5762b"))}function Wu(i,e,t,n,r,s){let o=hr[n][r],l=n===2;i.save(),i.scale(e/1320,t/1e3);let c=i.createLinearGradient(0,0,1320,720);c.addColorStop(0,s?"#ecce96":"#edd6a6"),c.addColorStop(.35,s?"#f8e7bf":"#fff0d6"),c.addColorStop(1,s?"#d8b27b":"#f1dbb8"),i.fillStyle=c,i.fillRect(0,0,1320,1e3);let a=xt(12147);for(let v=0;v<4e3;v++)i.fillStyle=v%2?"#794f2719":"#f2dbad59",i.fillRect(a()*1320,a()*1e3,a()*9+.5,1);let h=l?"#225857":"#863c2a",d=l?"#122f39":"#253752";if(i.strokeStyle="#8f6e4482",i.lineWidth=3,i.strokeRect(37,34,1246,932),i.fillStyle=h,i.font="bold 42px Georgia,serif",i.textAlign="left",i.fillText(l?"B. DE SPINOZA":"B. RUSSELL",91,119),i.textAlign="right",i.font="italic 38px Georgia,serif",i.fillText(o.folio,1221,118),i.strokeStyle=h,i.lineWidth=3,It(i,87,151,1232,151),i.strokeStyle=h,i.lineWidth=3.8,l){for(let v of[-1,1])i.beginPath(),i.ellipse(210,468,99,172,0,0,Re),i.stroke(),It(i,68,468+95*v,205,468+95*v),It(i,205,468+95*v,359,468);i.setLineDash([10,8]),It(i,65,468,378,468),It(i,210,247,210,703),i.setLineDash([])}else{for(let v of[-1,1])i.beginPath(),i.arc(201,449+67*v,113,0,Re),i.stroke(),It(i,81,449,317,449);i.fillStyle=h,i.font="italic 41px Georgia,serif",i.textAlign="center",i.fillText("A",202,337),i.fillText("B",202,585)}i.textAlign="left",i.font='italic 63px Georgia,"Times New Roman",serif',i.fillStyle=d;let u=[],p="";for(let v of o.en.split(" ")){let f=p?p+" "+v:v;p&&i.measureText(f).width>794?(u.push(p),p=v):p=f}p&&u.push(p);let m=Math.min(93,496/u.length);i.fillStyle="#b2864c",i.font="italic 161px Georgia,serif",i.fillText("\u201C",399,303),i.font='italic 63px Georgia,"Times New Roman",serif',i.fillStyle=d,u.forEach((v,f)=>i.fillText(v,406,541+(f-(u.length-1)/2)*m,803)),i.strokeStyle=h,i.lineWidth=2,It(i,87,808,1232,808),i.font="italic 39px Georgia,serif",i.fillStyle=h,i.fillText(o.sourceEn,89,899,904),i.textAlign="right",i.font="bold 38px Georgia,serif",i.fillText("0"+(r+1)+" / 03",1232,899),i.restore()}function ju(i,e,t,n,r){let{x:s,y:o,z:l,w:c,h:a}=rs,h=t===2,d=h?"#2d5c57":"#783729",u=new Ot;i.scene.add(u),u.name="ReadingDesk",u.position.set(s,o,l),u.rotation.y=h?.034:-.034;let p=i.paper=Ka(u,c,a,"ReadingLeaf",(m,v,f)=>Wu(m,v,f,t,0,n),r?660:1320,r?500:1e3);p.rotation.x=-is/2,p.userData.index=t,p.userData.night=n,p.userData.page=0,u.updateMatrixWorld(!0),e.box(s,o-.007,l,c+.026,.009,a+.026,d,[0,u.rotation.y,0]);for(let m of[-1,1])e.box(.033*m,o-.004,l+.171,.023,.003,.038,"#ceac6d",[0,.05,0]);e.box(s-.002,o-.003,l+.002,c,.003,a+.003,"#dbc399",[0,u.rotation.y+.014,0]);for(let m of[-1,1])e.ell(s+.196*m,o+3e-4,l-.148,.009,.002,.009,"#ba8f4f")}function pc(i,e){let t=i?.paper;if(!t||t.userData.page===e||!hr[t.userData.index]?.[e])return;let n=t.material.map.image;Wu(n.getContext("2d"),n.width,n.height,t.userData.index,e,t.userData.night),t.userData.page=e,t.material.map.needsUpdate=!0}function Xu(i,e,t,n=1){i.save(),i.translate(e,t),i.scale(n,n),i.rotate(-.045),i.fillStyle="#a94028",i.fillRect(-48,-46,96,94),i.strokeStyle="#f0c692",i.lineWidth=3,i.strokeRect(-42,-40,84,82),i.font="bold 35px KaiTi,STKaiti,serif",i.fillStyle="#ffe1b2",i.textAlign="center",i.textBaseline="middle",i.fillText("\u7AF9",0,-16),i.fillText("\u5F71",0,20),i.restore()}function Bf(i,e,t,n){i.save(),i.scale(e/464,t/1200);let r=i.createLinearGradient(0,0,464,0);r.addColorStop(0,"#103b37"),r.addColorStop(.52,n?"#42604c":"#35645a"),r.addColorStop(1,"#13372f"),i.fillStyle=r,i.fillRect(0,0,464,1200);let s=xt(7346);for(let o=0;o<640;o++){i.strokeStyle=o%2?"#ecd79f12":"#27463622",i.lineWidth=.8+s()*1.4;let l=1200*s();It(i,0,l,464,l+.34)}i.strokeStyle="#c79c59",i.lineWidth=4,i.strokeRect(16,14,432,1172),i.lineWidth=2,i.strokeRect(26,24,412,1152),i.fillStyle="#f9ebc5",i.fillRect(194,71,189,789),i.strokeStyle="#c29851",i.lineWidth=4,i.strokeRect(202,80,173,771),i.fillStyle="#34382b",i.font="bold 122px KaiTi,STKaiti,SimSun,serif",i.textBaseline="middle",i.textAlign="center",[..."\u7B54\u9646\u539F\u9759\u4E66"].forEach((o,l)=>i.fillText(o,288,194+l*139)),i.font="61px KaiTi,STKaiti,SimSun,serif",i.fillStyle="#f3db9b",[..."\u9633\u660E\u624B\u672D"].forEach((o,l)=>i.fillText(o,107,564+l*71)),Xu(i,319,1069,1.28),i.restore()}function qu(i,e,t,n,r,s){i.save(),i.scale(e/1200,t/1290);let o=i.createLinearGradient(0,0,1150,1210);o.addColorStop(0,n?"#d4b484":"#e9d6a9"),o.addColorStop(.45,n?"#f1dfb3":"#fff6db"),o.addColorStop(1,n?"#e5c691":"#efdaaa"),i.fillStyle=o,i.fillRect(0,0,1200,1290);let l=xt(9814+r);for(let m=0;m<5800;m++)i.fillStyle=m%2?"#74442114":"#fffdf18c",i.fillRect(1200*l(),1290*l(),1+l()*8,.8+l()*.9);i.strokeStyle="#96582c80",i.lineWidth=2.2,i.strokeRect(37,51,1126,1188),i.lineWidth=1,i.strokeRect(47,61,1106,1168);for(let m=0;m<5;m++)i.strokeStyle="#a061364a",It(i,264+m*189,62,264+m*189,1228);i.save(),i.globalAlpha=.52,$a(i,60,1366,1.15),i.restore(),i.save(),i.globalAlpha=.3,$a(i,1213,458,-.66),i.restore();for(let m of[424,856]){let v=i.createLinearGradient(0,m-45,0,m+33);for(let[f,g]of[[0,"#6d4b2200"],[.51,"#a6672f12"],[.556,"#86532429"],[.59,"#fff9d582"],[1,"#fff9d500"]])v.addColorStop(f,g);i.fillStyle=v,i.fillRect(0,m-45,1200,80)}let c='px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif';i.textAlign="center",i.textBaseline="middle",i.font="64"+c,i.fillStyle="#686246",[..."\u539F\u9759"].forEach((m,v)=>i.fillText(m,1098,155+v*76)),i.fillStyle="#a94a2d",i.beginPath(),i.arc(1097,316,6,0,Re),i.fill();let a=Qn[r],h=Gu[r],d=Math.ceil(h.length/7),u=Math.ceil(h.length/d),p=0;for(let m of a){if(/[，。“”]/u.test(m)){if(s)continue;let g=m==="\u201C"?p:p-1,x=g%u,y=925-Math.floor(g/u)*189,S=176+x*148;if(i.fillStyle="#ab3a23",i.strokeStyle=i.fillStyle,i.lineWidth=3.3,m==="\u201C"||m==="\u201D"){let R=m==="\u201C"?66:-66,M=m==="\u201C"?-66:66;It(i,y+R,S+M,y+R-Math.sign(R)*25,S+M),It(i,y+R,S+M,y+R,S+M-Math.sign(M)*25)}else i.beginPath(),i.arc(y+55,S+66,7,0,Re),m==="\u3002"?i.stroke():i.fill();continue}let v=925-Math.floor(p/u)*189,f=176+p%u*148;i.save(),i.translate(v+l()*4-2,f+l()*5-2),i.rotate(.042*(l()-.5)),s?(i.fillStyle="#b9ac86",i.beginPath(),i.arc(0,0,7,0,Re),i.fill()):(i.fillStyle="#2f372c",i.font="bold "+Math.round(119+l()*5)+c,i.fillText(m,0,0)),i.restore(),p++}i.fillStyle="#3d4939",i.font="75"+c,[..."\u738B\u5B88\u4EC1"].forEach((m,v)=>i.fillText(m,154,653+88*v)),Xu(i,153,969,1.15),i.fillStyle="#825835",i.font="46"+c,i.fillText("\u7B2C"+"\u4E00\u4E8C\u4E09\u56DB\u4E94\u516D\u4E03"[r]+"\u7B3A",593,1166),i.restore()}function Yu(i,e,t,n){let{x:r,y:s,z:o,w:l,h:c}=ss,a=new Ot;a.name="BambooCorrespondence",i.scene.add(a);let h=.029;for(let S=0;S<3;S++)e.box(r+.002-S*.002,s-.01+S*.0025,o+.002+S*.001,l,.002,c,S===1?"#c0a26e":"#e5c890",[0,h+.018*(S-1),0]);e.box(-.034,s-.009,o+.236,.023,.003,.1,"#a13a25",[0,.026,0]);let d=i.letter=Ka(a,l,c,"ReplyToLu",(S,R,M)=>qu(S,R,M,t,0,!1),n?704:1200,n?757:1290);d.userData.night=t,d.userData.page=0,d.userData.conceal=!1,d.position.set(r,s,o),d.rotation.set(-is/2,0,h);let u=new ht(l,c,8,30),p=u.attributes.position;for(let S=0;S<p.count;S++){let R=p.getX(S)/l+.5,M=p.getY(S)/c+.5,I=.012*Math.pow(Math.max(0,R-M-.74)/.26,2);p.setZ(S,.0025*Math.sin(3*is*M)+.0011*(R-.5)+I)}u.computeVertexNormals(),d.geometry.dispose(),d.geometry=u;let m=-.295,v=.27,f=.119,g=.309,x=.102;e.box(m,.539,v,f+.003,.012,g+.003,"#273e30",[0,x,0]);let y=i.letterSleeve=Ka(a,f,g,"ReplySleeve",(S,R,M)=>Bf(S,R,M,t),n?232:464,n?600:1200);y.position.set(m,.546,v),y.rotation.set(-is/2,0,x);for(let S=-1;S<=1;S++)e.box(m+.009,.549,v+.085+S*.005,f+.004,.005,.005,S?"#933b2b":"#df8d4c",[0,x,0]);e.ell(m-.036,.553,v+.09,.014,.006,.012,"#dba44e"),e.box(.004,.567,.112,.259,.015,.021,"#90a481",[0,h,0]),e.box(.004,.575,.112,.23,.003,.011,"#c5d4a9",[0,h,0]);for(let S of[-1,1])e.box(.004+.116*S,.567,.112-.003*S,.017,.017,.024,"#b3914f",[0,h,0]);a.updateMatrixWorld(!0)}function eo(i,e,t=!1){let n=i?.letter;if(!n)return;let r=n.userData,s=e<0?0:e;if(!Qn[s]||r.page===s&&r.conceal===t)return;let o=n.material.map,l=o.image;qu(l.getContext("2d"),l.width,l.height,r.night,s,t),r.page=s,r.conceal=t,o.needsUpdate=!0}function Zu(i,e,t){if(i.letter&&(e.intersectObject(i.letter,!1).length||e.intersectObject(i.letterSleeve,!1).length))return"letter";if(i.stele){let n=e.intersectObject(i.stele.slab,!1)[0];if(n){let r=Math.round((1646-2016*n.uv.x)/226);return t==="stele"&&r>=0&&r<7?"joy:"+r:"stele"}}return i.paper&&e.intersectObject(i.paper,!1).length?"paper":null}var yt=Math.PI,Ut=(i,e)=>.025+.08*Math.sin(i*.48+e*.18)+.06*Math.sin(e*.55)-1.24*(1-Ei(2.12,3.37,Math.abs(e-4.4-.5*Math.sin(i*.47))))+.44*Ei(7,17,Math.abs(i))+.48*Ei(11,22,-e),Ai=i=>Math.sin((i+6)*.295)*.61,as="#563f35",Ju="#909480",zf={vertexShader:"varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec3 v;uniform vec3 top,rim,disk;uniform float night;void main(){vec3 d=normalize(v);vec3 sl=normalize(vec3(.245,.297,-1.));float dist=length(sl-d);vec3 col=mix(rim,top,smoothstep(-.05,.58,d.y));float q=sin(d.x*16.+d.z*5.)*.011+sin(d.x*26.)*.014;col=mix(col,rim,.3*(1.-smoothstep(.002,.026,abs(d.y-.24+q))));col+=disk*((1.-smoothstep(.047,.049,dist))*.99+.5*exp(-12.*dist)+.16*exp(-4.*dist));if(night>.5){vec2 st=d.xz/(.055+abs(d.y))*106.;vec2 u=floor(st);float n=fract(sin(dot(u,vec2(13.21,67.143)))*54531.);col+=vec3(.8,.92,1.)*step(.966,n)*smoothstep(.1,.5,d.y)*(1.-smoothstep(.0,.15,length(fract(st)-.5)));}gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`};function Ku(i,e,t,n,r){let{scene:s}=i,o=i.trail=[],l=25231+e*19,c=xt(l),a=new Ct(l),h=new Ct(382),d=new Ct(99),u=new Ct(34),p=e<2,m=e===1,v=e===2,f=e===3,g=n?"#152845":["#74a5ac","#6c9fbc","#8cb2b7","#778eaf"][e],x=n?"#40506c":["#ffe0b2","#ffeecc","#f6d7b0","#eec7b6"][e],y=new qe(new Qi(178,48,32),new gt({...zf,depthWrite:!1,side:Pt,uniforms:{top:{value:new Ce(g)},rim:{value:new Ce(x)},disk:{value:new Ce(n?"#d3e8ff":"#ffdfaa")},night:{value:Number(n)}}}));y.renderOrder=-5,s.add(y),s.background=new Ce(x),s.fog=new Ir(x,n?.02:.0165);let S=new mn(n?"#a4c7ff":"#ffe0a3",n?1.18:2.32);S.position.set(13,18,6),S.target.position.set(0,0,-4),S.castShadow=!r,S.shadow.mapSize.set(1536,1536),Object.assign(S.shadow.camera,{left:-23,right:23,bottom:-21,top:21,near:.4,far:72}),S.shadow.normalBias=.032,S.shadow.bias=-38e-5,S.shadow.camera.updateProjectionMatrix(),s.add(S,S.target,new mi(n?"#8aafff":"#fdf6e4",n?"#514b72":"#9ea594",n?1.05:1.62));let R=new mn(n?"#ae98d1":"#ffbf69",n?.47:.85);R.position.set(-6,8,-13),s.add(R);let M=i.glows=[];function I(T,_,b,A=1){M.push([T,_,b,A])}function L(T,_,b,A=1,w=!1){let k=w?"#ad4424":"#6a6251";w||(a.tube(T,_+.38*A,b,.102*A,.83*A,.09*A,k,6),a.tube(T,_+.12*A,b,.31*A,.24*A,.27*A,Ju,6)),a.tube(T,_+.8*A,b,.25*A,.08*A,.26*A,k,8),h.tube(T,_+1.04*A,b,.16*A,.4*A,.16*A,n?"#ffd989":"#ffdd84",10),a.tube(T,_+1.35*A,b,.4*A,.22*A,.08*A,"#30434a",6),a.ell(T,_+1.51*A,b,.073*A,.11*A,.073*A,"#c19a4d");for(let F=0;F<4;F++)a.tube(T+Math.cos(F*yt/2)*.163*A,_+1.03*A,b+Math.sin(F*yt/2)*.163*A,.018*A,.51*A,.016*A,k,4);I(T,_+1.06*A,b,1.95*A)}let P=["#33706c","#567a72","#6d8e89","#69828d"];for(let T=0;T<3;T++){let _=[];for(let b=0;b<=86;b++){let A=b/86*4.4-2.2,w=43+T*20+Math.sin(b*.34)*2.1,k=Math.sin(b*.245+T*1.24)*6+Math.sin(b*.82+T*6.6)*2+c()*2.7,F=(T*5+7+k+6*Math.abs(Math.sin(A*1.5)))*(f?.46:1),z=(ie,Q,he)=>[Math.sin(ie)*Q,he,-Math.cos(ie)*Q],W=[z(A,w-10,-3),z(A+.01,w,F*.67),z(A,c()*3+w+1,F)];if(b){let ie=De(P[e],"#a1adb3",T*.18+c()*.14);for(let Q=0;Q<2;Q++)u.quad(_[Q],W[Q],W[Q+1],_[Q+1],Nn(ie,.76+c()*.34))}_=W}}u.mesh(s,new at({vertexColors:!0,side:rt}),!1,!1);let X=m?"#819451":f?"#7e986a":"#829052";for(let T=-36;T<36;T++)for(let _=-38;_<32;_++){let b=T*.8,A=_*.8,w=(F,z)=>[F,Ut(F,z),z],k=Ut(b,A)<-.38?"#536b63":De(X,"#315943",c()*.53+Ei(6,18,Math.abs(b))*.36);f&&b>10||a.quad(w(b,A),w(b,A+.8),w(b+.8,A+.8),w(b+.8,A),k)}let J=i.water=new qe(new ht(175,142),new gt({uniforms:{time:{value:0},low:{value:new Ce(n?"#25455e":"#327479")},high:{value:new Ce(n?"#7295ad":"#93c6be")},mist:{value:new Ce(x)}},vertexShader:"varying vec3 w;void main(){vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}",fragmentShader:`varying vec3 w;uniform vec3 low,high,mist;uniform float time;void main(){float a=sin(w.z*13.+w.x*2.+sin(w.x*3.+time*.7)+time*.9);float m=sin(w.x*2.5+w.z*6.-time)+sin(w.z*32.+sin(w.x*1.8+time)*3.-time*1.3);float f=pow(1.-max(0.,normalize(cameraPosition-w).y),3.);vec3 c=mix(low,high,.25+.08*a+.054*m+.43*f);c+=smoothstep(2.28,2.87,m+a)*vec3(.52,.45,.28);c=mix(c,mist,smoothstep(18.,79.,distance(w,cameraPosition))*.94);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));J.rotation.x=-yt/2,J.position.y=-.46,s.add(J);function G(T,_,b,A,w=1){a.ell(T,_-A*.12,b,A,A*w*.75,A*(.68+.34*c()),De("#677772","#beb99d",c()*.57),[.23,c()*Re,.16]),a.ell(T,_+A*w*.36,b,.74*A,.25*A,.64*A,De("#34583e","#899755",c()),[.22,c()*3,0])}for(let T=0;T<105;T++){let _=(c()-.5)*39,b=4.4+(T%2?-1:1)*(2.13+c()*1.24)+.5*Math.sin(_*.47);Math.abs(_-Ai(b))<2.1||f&&_>10||G(_,Ut(_,b)-.1,b,.35+c()*.85)}for(let T=0;T<35;T++){let _=19-T*.73,b=Ai(_);if(!(_>1.05&&_<7.65))for(let A=0;A<2;A++)a.box(b+(A?.67:-.67),Ut(b,_)-.012,_,1.28+c()*.1,.17,.68+c()*.05,De("#9d9c82","#e5cfaa",c()),[.012,c()*.034,.005])}let te=T=>.235+.49*(1-((T-4.4)/3.6)**2),O=1.55;for(let T=0;T<=21;T++){let _=.86+T*.332,b=Ai(_),A=te(_),w=p?"#9a3f26":"#755344";a.box(b,A,_,3.44,.2,.32,De("#9f7253","#e2b684",c()*.5),[(_-4.4)*.074,0,0]);for(let k of[-1,1])if(T%3===0&&(a.box(b+O*k,A+.34,_,.128,.96,.128,w),a.tube(b+O*k,A+.87,_,.13,.13,.045,"#d39847",7)),T)for(let F of[.69,.3,-.18])a.beam([b+O*k,A+F,_],[Ai(_-.332)+O*k,te(_-.332)+F,_-.332],.125,F<0?.27:.1,w)}for(let T of[-4.7,-.55,8.55,13.25,17.6])for(let _ of[-1,1]){let b=Ai(T)+_*(T<0?2.45:2.2);L(b,Ut(b,T),T,T<0?1.4:1.11)}function N(T,_,b){d.ell(T,Ut(T,_)+.06,_,b,.048,b*.83,"#15211e")}function B(T,_,b,A,w,k=Ut(T,_)){let F=c()*Re,z=Math.cos(F)*b*.086,W=Math.sin(F)*b*.086,ie=[T+z,k+b*.86,_+W],Q=De("#402c25","#6c5343",c());if(a.branch([T,k-.18,_],ie,b*.04,b*.008,Q,7),N(T,_,.21*b),A===0){let me=w||De("#1c4543","#466745",c());for(let ge=0;ge<5;ge++){let _e=ge/5;a.tube(T+z*(_e*.65+.38),k+b*(.39+_e*.64),_+W*(_e*.65+.38),b*(.235-_e*.155),b*(.36-_e*.14),.001,Nn(me,.82+.37*_e),7,[.025,F+.15*ge,-.012])}return}let he=w||De("#a64929","#edaa35",c()*.94);for(let me=0;me<(r?5:7);me++){let ge=F+me*2.4,_e=b*(me===6?.055:.14+c()*.19),Ee=me/7,Te=[T+z*.45,k+b*(.31+.32*Ee),_+W*.45],fe=[T+z+Math.cos(ge)*_e,k+b*(.59+.36*Ee),_+W+Math.sin(ge)*_e],Me=[pt(Te[0],fe[0],.61),pt(Te[1],fe[1],.38),pt(Te[2],fe[2],.61)];a.branch(Te,Me,b*.018,b*.013,Q,5),a.branch(Me,fe,b*.013,b*.005,Q,5);for(let we=0;we<(r?2:4);we++){let Ze=we*2.4+ge,xe=(we===0?.19:.112)*b;a.ell(fe[0]+Math.cos(Ze)*we*b*.046,fe[1]+c()*.06*b,fe[2]+Math.sin(Ze)*we*b*.041,xe,xe*(A===2?.45:.68),xe,Nn(he,.65+.42*Ee+c()*.42),[.14,Ze,.09],0,we===0)}}}for(let T=0;T<(r?88:164);T++){let _=(c()-.5)*58,b=-28+c()*43;Math.abs(_)<13&&b>-16.3||Math.abs(b-4.4)<2.92||f&&_>8||!e&&Math.abs(_)<15&&b>-23||B(_,b,4+c()*8.8,0)}for(let T of[-1,1]){for(let[_,b]of[-4.4,.35,8.4,11.8,15.35,19.2].entries()){let A=T*((e===0?T>0?[11.4,11.48,8.01,7.32,7.35,7.91]:[14.42,14.54,8.01,7.32,7.35,7.91]:m&&T<0?[10.67,9.46,6.92,5.73,5.69,5.54]:[8.1,6.06,5.9,5.42,5.68,5.5])[_]+c()*1.2),w=e===0?T<0?"#f4ab31":"#ce5427":e===1?T<0?"#dda9ab":"#8fa63e":e===2?"#cc912d":"#bf8c37",k=_%3===0||_===1&&T<0,F=5.2+c()*3+(_>2?e===0?1:2.8:0),z=(5-_)*2+(T<0?0:1),W=t[z],ie=k?w:De("#18534b","#598046",c()),Q=[["#255449",0],["#568238",1],["#e9ab38",1],["#fc9aa3",1]][W];if(B(A,b,F,Q?Q[1]:k?1:2,Q?Q[0]:ie),o[z]={x:A,y:Ut(A,b)+F*.57,z:b,index:z},Q){let he=A-T*.5,me=Ut(A,b)+1.54;a.box(he,me,b+.27,.49,.66,.09,"#795037",[0,-T*.45,.04]),h.box(he,me,b+.34,.41,.55,.05,"#ffe5a9",[0,-T*.45,.04]),a.ell(he,me,b+.41,.121,.168,.04,Q[0],[0,-T*.45,-.49])}}for(let _=0;_<22;_++){let b=T*(9+c()*5),A=c()*26-12;if(!(Math.abs(A-4.4)<3||f&&T>0||!e&&b<0&&A>-8.9&&A<10))if(m){let w=Ut(b,A),k=4+c()*7;a.branch([b,w,A],[b+.6*T,w+k,A],.092,.042,"#6f9246");for(let F=1;F<8;F++)a.ell(b+.5*T+Math.sin(F),w+k*(.49+F*.068),A,.84,.21,.39,De("#3c6844","#9dab3b",c()),[.11,F,-T*.26])}else B(b,A,4+c()*6,0)}}for(let T=0;T<(r?640:2330);T++){let _=c()*29-14.5,b=c()*31-10.7,A=Ut(_,b);if(Math.abs(_-Ai(b))<1.53||A<-.25||b<-5.2&&Math.abs(_)<7.8||f&&_>9.5||!e&&_>-14&&_<10&&b<1.5||m&&_<0&&_>-9&&b<.28)continue;let w=De("#34583f","#babe5f",c()),k=.1+c()*.41;for(let F=0;F<4;F++)a.tri([_-.05,A-.06,b],[_+.045,A-.06,b-.03],[_+Math.cos(1.61*F)*k*.75,A+c()*.21+k,b+Math.sin(1.61*F)*k*.74],w);T%7===0&&a.ell(_,A+k,b,.085,.064,.081,T%3?"#ffda7c":"#fff1cf"),T%18===0&&a.ell(_,A+.01,b,.55,.29,.43,De("#286050","#92a045",c())),T%27===0&&G(_,A,b,.3+c()*.55)}for(let T=0;T<(r?56:175);T++){let _=c()*20-5,b=Ai(_)+(c()-.5)*5.5;_>1&&_<7.72||a.ell(b,Ut(b,_)+.11,_,.092,.012,.046,T%3?"#e9a23b":"#c46027",[0,T,0])}let q=m?"#644038":"#923a24",Z="#233941",re="#d59843",ae="#eddeb8",de=-9.65;function Y(T,_,b,A=1){a.tube(T,_+.14*A,b,.31*A,.28*A,.265*A,Ju,8),a.tube(T,_+.29*A,b,.265*A,.075*A,.27*A,ae,8)}function H(T,_,b,A,w,k,F="#2b4945"){let z=document.createElement("canvas");z.width=720,z.height=214;let W=z.getContext("2d");W.fillStyle=F,W.fillRect(0,0,720,214),W.strokeStyle="#d5aa63",W.lineWidth=6,W.strokeRect(9,9,702,196),W.lineWidth=2,W.strokeRect(19,19,682,176),W.font="bold 128px KaiTi,STKaiti,SimSun,serif",W.fillStyle="#ffdc8f",W.textBaseline="middle",W.textAlign="center",[...A].forEach((he,me)=>W.fillText(he,360+(me-(A.length-1)/2)*146,113));let ie=new kt(z);ie.colorSpace=nt;let Q=new qe(new ht(w,k),new at({map:ie}));Q.position.set(T,_,b),s.add(Q)}function K(T,_,b,A){for(let w=0;w<5;w++){let k=(w+1)*T/5;a.box(_,k-.12,b-w*.42,A-w*.076,.25,.58,De("#85877e","#c2b999",c()*.9)),a.box(_,k-.052,b-w*.42+.265,A-w*.076,.09,.07,"#dfcba2")}}function $(T,_,b,A,w,k,F=Z){let z=A-w*.83;for(let W=0;W<4;W++){let Q=function(_e,Ee){let Te=pt(A,z,Ee),fe=w*(1-Ee),Me=W<2?_e:1,we=W<2?_e*Te:ie*Te,Ze=W<2?ie*fe:_e*fe,xe=Math.pow(Math.abs(Me),4)*(W<2?1:Math.pow(Math.abs(_e),4))*k*.23*(1-Ee)+k*.085*Math.pow(Math.abs(Me),5);return[T+we,_+k*(.3*Ee+.7*Ee*Ee)+xe,b+Ze]},ie=W%2===0?1:-1,he=A<4,me=he?r?8:14:r?W<2?22:14:W<2?48:28,ge=he?3:r?4:6;for(let _e=0;_e<me;_e++){let Ee=2*_e/me-1,Te=2*(_e+1)/me-1;for(let we=0;we<ge;we++){let Ze=Q(Ee,we/ge),xe=Q(Te,we/ge),Ve=Q(Te,(we+1)/ge),Be=Q(Ee,(we+1)/ge);a.quad(Ze,xe,Ve,Be,Nn(F,1.13+_e%2*.12+c()*.09)),_e%2===0&&(!he||!r)&&a.branch(Ze,Be,.047,.046,"#4d6161",5)}let fe=Q(Ee,0),Me=Q(Te,0);a.beam(fe,Me,.126,.164,Z),a.ell(fe[0],fe[1]-.012,fe[2],.061,.062,.073,m?"#8b958c":re)}}a.box(T,_-.09,b,A*1.74,.21,w*1.74,q),a.box(T,_-.216,b,A*1.58,.081,w*1.62,re);for(let W of[-1,1]){a.branch([T,_+k+.073,b],[T+z*W,_+k*1.1,b],.126,.123,F,8),a.branch([T+z*W,_+k*1.09,b],[T+z*1.025*W,_+k*1.23,b],.146,.067,F,6);for(let ie of[-1,1]){let Q=[T+W*A,_+k*.322,b+ie*w];a.branch(Q,[T+W*A*1.043,_+k*.53,b+ie*w*1.04],.119,.036,"#344b51",7),a.branch([T+W*z,_+k*1.1,b],[T+W*(A*.55+z*.45),_+k*.449,b+w*.55*ie],.103,.086,"#344b51",7),a.branch([T+W*(A*.55+z*.45),_+k*.449,b+w*.55*ie],Q,.085,.095,"#344b51",7),m||(a.tube(Q[0],Q[1]-.2,Q[2],.011,.46,.011,as,4),a.tube(Q[0],Q[1]-.47,Q[2],.107,.15,.052,re,7),h.ell(Q[0],Q[1]-.61,Q[2],.035,.094,.035,"#ff9f3d"))}}}function le(T,_,b,A,w,k=6){h.box(T,_,b,A,w,.085,n?"#f6b554":m?"#ffe2a1":"#f3b65f");for(let F=0;F<=k;F++)a.box(T+A*(F/k-.5),_,b+.06,.047,w,.065,q);for(let F of[-.5,-.37,-.225,.22,.37,.5])a.box(T,_+w*F,b+.061,A,.06,.07,q)}function oe(T,_){let b=_+3.12,A=.96,w=m?"#ecddbf":"#c8703b";a.box(T,.4,_,13,.88,8.35,"#746e60"),a.box(T,.89,_,13.12,.22,8.56,"#ccbf9d"),a.box(T,2.56,_,10.7,3.2,5.09,w);for(let F of[-4.9,-2.18,2.18,4.9]){let z=T+F;for(let W of[-3.16,3.16]){a.tube(z,2.78,_+W,.21,3.56,.17,q,10),Y(z,A,_+W,.96);for(let ie of[1.39,3.88,4.16])a.tube(z,ie,_+W,.212,.083,.212,re,9);for(let ie=0;ie<3;ie++){a.box(z,3.92+ie*.175,_+W,.55+ie*.42,.17,.61+ie*.3,ie===1?Z:q);for(let Q of[-1,1])a.beam([z,3.63,_+W],[z+.85*Q,4.24,_+W],.135,.18,q)}}}let k=_+2.58;a.box(T,2.18,k,2.93,2.58,.13,"#46231c");for(let F of[-4.44,-2.69,2.69,4.44])le(T+F,2.58,k+.04,1.52,2.1);for(let F of[-1,1]){a.box(T+F*.69,2.25,k+.14,1.3,2.47,.19,q),le(T+F*.69,2.64,k+.3,1.15,1.5,5),a.ell(T+F*.19,1.92,k+.41,.073,.073,.061,re),L(T+F*3.48,2.08,b+1,1.24,!0),a.tube(T+F*3.48,4.22,b+1,.023,.64,.023,q,5);for(let z=0;z<5;z++){let W=T+F*(2.3+z*.92);a.box(W,1.37,b+.74,.104,.91,.114,q),a.box(W,1.84,b+.74,.166,.097,.16,re)}a.box(T+F*4.22,1.67,b+.74,3.97,.1,.13,q),a.box(T+F*4.22,1.25,b+.74,3.93,.085,.11,q)}a.box(T,4.07,b,11,.48,.24,q),H(T,3.97,b+.64,m?"\u7AF9\u5F71\u4E66\u658B":"\u677E\u6708\u7985\u9662",2.74,.78),K(A,T,b+3.09,4.4);{$(T,4.56,_,7.32,4.58,2.91,"#25323b");for(let F of[-1,1]){a.box(F*9.23,1.27,_+3.47,5.7,2.58,.6,"#f0daba"),a.box(F*9.23,2.61,_+3.47,5.9,.21,.91,Z);let z=F*8.32;a.ell(z,1.54,_+3.82,.95,.95,.07,"#273e38");for(let W=0;W<18;W++){let ie=Q=>[z+.95*Math.cos(Q*Re/18),1.54+.95*Math.sin(Q*Re/18),_+3.88];a.branch(ie(W),ie(W+1),.09,.09,"#627474",6)}F>0&&B(F*7.4,_+5.37,4.81,1,"#c46561")}}}if(p)m?(oe(0,de),Hu(i,a,h,n,r)):(Bu(i,n,r),kf(a,h,{plaque:H,steps:K,lattice:le,fire:I,eco:r,night:n,rock:G}));else{let T=(w,k,F,z,W,ie,Q,he=!1)=>{let ge=k+W/2;a.box(w,.66+z*.5,k,F,z,W,Q);for(let _e of[-1,1]){let Ee=k+_e*W/2;a.tri([w-F*.5,.66+z,Ee],[w+F*.5,.66+z,Ee],[w,.66+z+ie,Ee],Q),a.quad([w,.66+z+ie,k-W*.57],[w,.66+z+ie,k+W*.57],[w+_e*F*.569,.66+z-.25,k+W*.57],[w+_e*F*.569,.66+z-.25,k-W*.57],v?"#703d34":Z),a.beam([w,.66+z+ie,k+W*.575],[w+_e*F*.58,.66+z-.31,k+W*.575],.17,.145,ae),a.box(w+F*_e*.54,.66+z-.26,k,.19,.18,W*1.16,Z);for(let Te=0;Te<18;Te++)a.beam([w,.66+z+ie,k+W*(Te/17-.5)],[w+_e*F*.55,.66+z-.25,k+W*(Te/17-.5)],.092,.105,v?"#ad5639":"#455666");if(he)for(let Te=0;Te<5;Te++){let fe=F*(1.1-Te*.219),Me=.66+z+Te*ie*.218;a.box(w,Me+.225,ge+.56,fe,.68,.4,Q),a.box(w,Me+.59,ge+.56,fe+.15,.12,.49,ae)}}a.box(w,.66+z,k+W*.515,F*1.04,.129,.16,ae)},_=(w,k,F,z,W)=>{a.box(w,k,F,z+.25,W+.27,.19,ae),h.box(w,k,F+.13,z,W,.12,n?"#ffcb73":"#ffc577");for(let ie=0;ie<4;ie++)a.box(w+z*(ie/3-.5),k,F+.23,.055,W,.064,Z);for(let ie=0;ie<5;ie++)a.box(w,k+W*(ie/4-.5),F+.23,z,.052,.066,Z);a.box(w,k-W*.5-.11,F+.17,z+.53,.157,.43,ae),I(w,k,F+.29,z*1.48)},b=v?"#a35338":"#b7a787";a.box(0,.29,-9.8,13,.77,8.84,"#917c65"),K(.84,0,-3.65,3.2),T(0,-9.6,6.17,6.2,6.51,2.95,b,v);for(let w of[-1,1]){T(w*4.53,-10.42,3.56,4.17,5.3,1.95,v?"#8b5142":"#b8a884"),a.box(w*4.81,6.55,-11.37,.87,3.55,1.13,b),a.box(w*4.81,8.33,-11.37,1.13,.26,1.36,Z),_(w*4.54,2.56,-7.74,1.78,2.32),a.box(w*2.94,3.69,-6.32,.21,6.11,.16,ae);for(let k of[2.53,5.27])_(w*1.97,k,-6.27,1.16,1.9);L(w*1.17,1.69,-5.83,.86,!0);for(let k=0;k<18;k++)a.box(w*2.72,.95+.316*k,-6.29,.29+c()*.15,.127,.106,De(b,ae,.22))}_(0,5.27,-6.26,1.21,1.92),a.box(0,2.1,-6.21,1.9,2.87,.38,ae),a.box(0,2.04,-5.98,1.51,2.71,.22,Z);for(let w=0;w<5;w++)a.box((w-2)*.26,2.14,-5.85,.04,2.27,.04,"#4b6564");H(0,3.68,-5.75,v?"\u78E8\u955C\u5C0F\u5C4B":"\u6D77\u5D16\u4E66\u623F",2.03,.6,Z);let A=(w,k,F,z,W,ie,Q)=>{for(let he=0;he<W;he++){let me=ge=>[w+z*Math.cos(ge*Re/W),k+z*Math.sin(ge*Re/W),F];a.branch(me(he),me(he+1),ie,ie,Q,6)}};h.ell(0,7.89,-5.68,.632,.632,.084,"#ffcb83"),A(0,7.89,-5.55,.65,24,.09,ae);for(let w=0;w<6;w++)a.branch([0,7.89,-5.48],[.66*Math.cos(w*yt/3),7.89+.66*Math.sin(w*yt/3),-5.48],.027,.027,Z,5);if(I(0,7.89,-5.49,2.21),v){A(-5.9,1.71,-2.14,1.89,36,.105,as),A(-5.9,1.71,-1.56,1.89,36,.105,as);for(let k=0;k<12;k++){let F=k*yt/6,z=-5.9+1.85*Math.cos(F),W=1.71+1.85*Math.sin(F);a.beam([-5.9,1.71,-1.5],[z,W,-1.5],.09,.098,"#733d2c"),a.box(z,W,-1.85,.38,.14,1.02,"#975d3c",[0,0,F])}a.tube(-5.9,1.72,-1.81,.28,1.22,.27,re,12,[yt/2,0,0])}else{let w=[4.21,2.39,-2.75];for(let k=0;k<3;k++)a.branch([4.21+Math.sin(k*2.09)*1.42,.11,-2.75+Math.cos(k*2.09)*1.42],w,.086,.07,as,7);a.branch([3.66,2.07,-2.39],[5.94,3.47,-3.61],.142,.256,re,12),a.branch([5.94,3.47,-3.61],[6.17,3.61,-3.74],.317,.31,Z,12);for(let k=0;k<9;k++)a.box(-5.28+k*.47,.8,-1.93,.228,1.74,.156,ae),k<8&&a.box(-5.06+k*.47,.96,-1.93,.58,.164,.13,as)}}let E=new Xt({vertexColors:!0,side:rt});a.mesh(s,E,!0,!0),h.mesh(s,new at({vertexColors:!0,side:rt}),!1,!1),d.mesh(s,new at({transparent:!0,opacity:.31,depthWrite:!1}),!1,!1);let C=[];for(let T=0;T<(r?60:220);T++)C.push((c()-.5)*23,.5+4*c(),c()*27-10);let V=new je;V.setAttribute("position",new Se(C,3)),i.specks=new fn(V,new Yn({color:"#ffde8d",size:n?.05:.025,transparent:!0,opacity:.84,blending:Vt,depthWrite:!1})),s.add(i.specks)}function kf(i,e,{plaque:t,steps:n,lattice:r,fire:s,eco:o,night:l,rock:c}){let a="#913821",h="#324c51",d="#683325",u="#255854",p="#2d4949",m="#837963",v="#d4a353",f="#ebd1a0",g="#392825",x="#233c44",y="#4d716d",S=xt(74216),R=l?"#ffc355":"#f4cb78";function M(Y,H,K,$,le,oe,E){let C=$-le*.9,V=(_,b)=>K+oe*(.32*b+.68*b*b)+Math.pow(Math.abs(_),4)*oe*(.197-.17*b),T=(_,b)=>[Y+_*pt($,C,b),V(_,b),H];for(let _=0;_<4;_++){let b=_<2,A=_%2===0?1:-1,w=(z,W,ie=0)=>[Y+pt($,C,W)*(b?z:A),V(z,W)+ie,H+le*(b?A:z)*(1-W)],k=E?b?o?36:68:o?21:42:o?12:18,F=E?o?4:7:3;for(let z=0;z<k;z++){let W=z*2/k-1,ie=W+2/k;for(let ge=0;ge<F;ge++){let _e=ge/F,Ee=(ge+1)/F,Te=w(W,_e),fe=w(ie,_e),Me=w(ie,Ee),we=w(W,Ee),Ze=Nn(x,.98+z%2*.17+S()*.09);!b&&ge===F-1?i.tri(Te,fe,Me,Ze):i.quad(Te,fe,Me,we,Ze);let xe=w(W+.64/k,_e,.052),Ve=w(W+.64/k,Ee,.052);(E||z%2===0)&&(i.quad(Te,xe,Ve,we,y),i.quad(xe,w(W+1/k,_e),w(W+1/k,Ee),Ve,h))}if(i.quad(w(W,0),w(ie,0),w(ie,0,-.171),w(W,0,-.171),p),i.quad(w(W,0,-.135),w(ie,0,-.135),w(ie,.22,-.33),w(W,.22,-.33),d),!E||z%2)continue;i.beam(w(W,0,-.16),w(W,.22,-.31),.085,.096,a);let[Q,he,me]=w(W,0,-.085);b&&i.tube(Q,he,me,.082,.07,.082,"#526763",7,[yt/2,0,0]),b&&A===1&&i.ell(Q,he,me+.057,.032,.033,.022,v)}if(b)for(let z of[-1,1]){for(let he=0;he<F;he++)i.branch(w(z,he/F,.056),w(z,(he+1)/F,.056),.088,.089,h,6);let[W,ie,Q]=w(z,0);if(i.branch([W,ie,Q],[W+.21*z,ie+.29,Q+A*.16],.11,.041,y,7),E){i.tube(W,ie-.35,Q,.018,.79,.018,d,5),i.tube(W,ie-.79,Q,.137,.216,.058,v,7),i.ell(W,ie-.98,Q,.045,.115,.038,"#ba5335");for(let he=1;he<4;he++){let[me,ge,_e]=w(z,he*.053,.148);i.ell(me,ge,_e,.073,.107,.107,he===1?v:y)}}}}for(let _ of[-1,1]){let b=T(_,1);if(i.branch([Y,K+oe+.091,H],[b[0],b[1]+.09,H],.145,.137,h,8),i.branch([Y,K+oe+.157,H],[b[0],b[1]+.156,H],.04,.048,v,5),E){for(let A=0;A<8;A++){let w=k=>[b[0]+_*(.06+.396*Math.sin(k*1.45)),b[1]+.15+.8*k*k,H];i.branch(w(A/8),w((A+1)/8),.223-A*.022,.198-A*.022,A%2?y:h,8)}i.ell(b[0]+_*.107,b[1]+.245,H+.183,.106,.118,.063,v)}}i.box(Y,K-.228,H,$*1.73,.178,le*1.61,d),i.box(Y,K-.315,H,$*1.71,.09,le*1.6,p)}function I(Y,H,K,$){i.box(Y,H,K,.61,.28,.67,d);for(let le=0;le<3;le++){let oe=K+$*le*.38,E=H+.15+.236*le,C=.81+le*.284;i.box(Y,E,oe,C,.151,.203,le===1?u:a),i.box(Y,E+.113,oe+$*.162,.263,.147,.701,le===1?d:u),i.box(Y,E+.121,oe+$*.513,.159,.095,.033,v);for(let V of[-1,1])i.box(Y+C*.394*V,E+.126,oe,.203,.168,.22,le===1?v:d),i.beam([Y+.181*V,E-.039,oe],[Y+C*.481*V,E+.151,oe],.112,.143,a)}i.beam([Y,H-.38,K],[Y,H+.617,K+$*1.016],.216,.165,d)}function L(Y,H,K,$){i.box(Y,H,K,.73*$,.088*$,.054,v);for(let le of[-1,1])i.box(Y+le*.329*$,H,K,.09*$,.09*$,.086,"#e7c478",[0,0,yt/4]);i.box(Y,H,K+.018,.22*$,.22*$,.09,v,[0,0,yt/4]),i.box(Y,H,K+.079,.119*$,.119*$,.042,"#317269",[0,0,yt/4])}let P=-11.153,X=-7.02,J=1.087;i.box(0,.394,P,15.66,1.042,10.65,"#7f7663");for(let Y=0;Y<14;Y++)i.box(-7.15+Y*1.1,.537,-5.79,1.075,.456,.155,De(m,f,S()*.5));for(let[Y,H,K]of[[.109,15.97,10.98],[.793,15.77,10.98],[.965,16,11.15]])i.box(0,Y,P,H,.176,K,Nn(f,Y<.9?.71:.93));n(J,0,-3.739,4.58);for(let Y of[-1,1])i.beam([Y*2.23,.22,-3.5],[Y*2.078,1.058,-5.65],.223,.315,"#c1b394"),i.tube(2.16*Y,.348,-3.807,.145,.504,.145,"#e3cb9a"),i.ell(2.16*Y,.65,-3.807,.164,.143,.164,"#d8bf8c");i.box(0,2.86,P,13.93,3.766,6.71,"#89432c");let G=[-6.8,-5,-3.2,-1.39,1.39,3.2,5,6.8];for(let Y of[-1,1]){let H=Y===1?X:2*P-X;i.box(0,4.232,H,14.19,.519,.352,a),i.box(0,4.072,H+Y*.19,13.91,.039,.02,v),i.box(0,4.434,H+Y*.19,13.91,.038,.02,v);for(let K=0;K<G.length;K++){let $=G[K];i.tube($,2.693,H,.197,3.42,.16,"#9a3826",12),i.tube($,1.298,H,.298,.44,.24,"#958568",8);for(let E of[1.186,1.463,1.604,3.938,4.027])i.tube($,E,H,E<1.5?.282:.197,.074,E<1.5?.282:.197,v,8);if(I($,4.457,H,Y),!K)continue;let le=(G[K-1]+$)/2,oe=$-G[K-1];if(i.box(le,4.259,H+Y*.199,oe-.393,.256,.064,u),L(le,4.259,H+Y*.246,.84),Y===1)for(let E=0;E<3;E++)i.box(le,4.638+.238*E,H+.118+.375*E,oe,.159,.227,E===1?u:d),E===2&&i.box(le,4.691+.238*E,H+.242+.375*E,oe,.021,.043,v)}}let te=P+3.407;for(let Y of[-5.916,-4.12,-2.291,2.291,4.12,5.916])i.box(Y,2.503,te,1.66,2.938,.143,g),r(Y,2.73,te+.123,1.51,1.873,6),i.box(Y,1.443,te+.101,1.44,.484,.064,a),L(Y,1.443,te+.142,.68),i.box(Y,2.751,te+.181,.075,1.948,.091,u);for(let Y of[-1,1]){i.box(Y*.632,2.47,te+.038,1.237,2.783,.179,a),i.box(Y*.633,2.491,te+.119,1.06,2.57,.076,"#b64126");for(let H=0;H<3;H++)for(let K=0;K<6;K++)i.ell(Y*(.236+.398*H),1.423+.412*K,te+.169,.04,.041,.026,v);i.tube(.241*Y,2.521,te+.224,.128,.058,.128,v,12,[yt/2,0,0]);for(let H=0;H<12;H++){let K=$=>[.241*Y+.123*Math.sin($*Re/12),2.417+.123*Math.cos($*Re/12),te+.283];i.branch(K(H),K(H+1),.014,.014,"#6a421e",5)}for(let H=0;H<6;H++){let K=Y*(2.61+.917*H);i.box(K,1.526,-5.933,.116,.919,.125,a),i.box(K,2.004,-5.933,.188,.12,.187,p),i.ell(K,2.094,-5.933,.075,.077,.075,v)}i.box(Y*4.914,1.851,-5.931,4.696,.104,.151,a),i.box(Y*4.914,1.359,-5.931,4.696,.135,.137,u);for(let H=0;H<15;H++)i.box(Y*(2.718+H*.307),1.578,-5.931,.042,.43,.053,"#855331")}for(let Y of[-1,1])for(let H of[2.3,5.925]){let K=Y*H,$=3.213,le=X+.647;i.tube(K,4.177,le,.017,1.913,.017,"#4c3123",5),e.ell(K,$,le,.275,.37,.275,l?"#ff9442":"#d95329",null,0,!0);for(let oe=-2;oe<=2;oe++){let E=.276*Math.sqrt(1-(oe*.31)**2);i.tube(K,$+.105*oe,le,E,.013,E,"#a23521",12)}for(let oe of[-1,1])i.tube(K,$+.335*oe,le,.167,.063,.169,v,10);i.tube(K,$-.495,le,.066,.242,.026,"#cc4524",7),i.ell(K,$-.406,le,.039,.068,.039,v),s(K,$,le,l?1.85:.65)}i.box(0,4.104,X+.688,3.307,1.057,.186,g),i.box(0,4.104,X+.775,3.216,1,.089,v),t(0,4.104,X+.824,"\u677E\u6708\u7985\u9662",3.124,.927),M(0,P,5.831,8.615,5.995,3.106,!0);let O=-5.74,N=-.43;i.box(-7.261,.054,-4.431,9.004,.195,8.12,"#988e77");for(let Y=-4;Y<7;Y++)for(let H=0;H<9;H++){let K=-8.064+Y*.801,$=-.79-H*.891;i.box(K,.139,$,.77,.063,.855,De("#a29278","#d6c4a3",S()*.82))}for(let Y of[-1,1]){let H=O+Y*1.28;i.tube(H,1.38,N,.143,2.94,.118,a,10),i.tube(H,.275,N,.22,.513,.215,m,7);for(let le of[.596,2.35])i.tube(H,le,N,.155,.073,.159,v,9);i.beam([H,2.17,N],[H-.47*Y,2.568,N],.115,.121,d);let K=H+Y*1.011;i.box(K,.844,N-.146,1.995,1.74,.23,"#ebd5ac");for(let le of[.195,1.719])i.box(K,le,N-.146,2.103,.158,.41,le===.195?m:h);i.box(K,1.837,N-.146,2.171,.132,.612,x);for(let le=0;le<16;le++)i.branch([K-1.013+le*.134,1.902,N-.457],[K-1.013+le*.134,1.902,N+.147],.041,.044,y,5);let $=O+Y*1.629;i.tube($,2.255,N+.362,.012,.793,.013,g,5),e.ell($,2.161,N+.364,.155,.217,.155,l?"#ffcc6b":"#d75833",null,0,!0);for(let le of[1.939,2.382])i.tube($,le,N+.362,.109,.044,.12,v,8);i.tube($,1.847,N+.36,.035,.177,.031,a,7),s($,2.155,N+.421,l?1.168:.37)}i.box(O,2.692,N,3.673,.267,.396,a),i.box(O,2.546,N,3.749,.076,.409,u),M(O,N,3.072,2.134,.921,.689,!1),t(O,2.558,N+.25,"\u897F\u9662\u8BFB\u5048",1.644,.51),i.box(-10.68,.845,-.57,3.15,1.74,.23,"#ebd5ac");for(let Y of[.195,1.719])i.box(-10.68,Y,-.57,3.21,.158,.41,Y===.195?m:h);i.box(-10.68,1.837,-.57,3.26,.132,.612,x);for(let Y=0;Y<24;Y++)i.branch([-12.23+Y*.134,1.902,-.881],[-12.23+Y*.134,1.902,-.277],.041,.044,y,5);for(let Y of[-1,1]){let H=O+Y*2.291;i.tube(H,.963,-.416,.488,.067,.487,h,20,[yt/2,0,0]),i.tube(H,.963,-.374,.431,.053,.43,u,20,[yt/2,0,0]);for(let K=0;K<6;K++){let $=K*yt/3,le=(oe,E)=>[H+oe*Math.sin($)+E*Math.cos($),.963+oe*Math.cos($)-E*Math.sin($),-.336];i.branch(le(.04,0),le(.261,.108),.024,.021,v,5),i.branch(le(.04,0),le(.261,-.108),.024,.021,v,5);for(let oe of[-1,1])i.branch(le(.261,oe*.108),le(.412,0),.021,.014,v,5)}}for(let Y=0;Y<6;Y++){let H=-8.05+Y*.923,K=-.165+S()*.403;Math.abs(H-O)>1.13&&c(H,.018,K,.298+S()*.189)}let B=6.013,q=-3.01;i.box(B,.157,q,4.28,.416,3.17,"#908577"),i.box(B,.411,q,4.441,.122,3.26,"#d7c697");for(let Y of[-1,1])for(let H of[-1,1]){let K=B+Y*1.577,$=q+H*1.03;i.tube(K,1.738,$,.127,2.733,.103,a,8),i.tube(K,.601,$,.199,.255,.182,f,7),i.box(K,2.941,$,.47,.169,.59,d),i.box(K,3.129,$,.784,.216,.839,u)}i.box(B,2.78,q,3.868,.266,.304,a),i.tube(B,2.545,q,.087,.62,.076,v,7);let Z="#576350";i.tube(B,1.75,q,.598,1.249,.429,Z,20),i.tube(B,2.385,q,.431,.191,.164,Z,20);for(let[Y,H]of[[1.138,.672],[1.306,.594],[2.019,.489],[2.289,.469]])i.tube(B,Y,q,H,.054,H,"#b78740",20);for(let Y=0;Y<12;Y++)i.ell(B+.489*Math.cos(Y*Re/12),2.093,q+.484*Math.sin(Y*Re/12),.044,.044,.044,v);i.tube(B+.975,1.369,q+.612,.094,1.26,.087,d,9,[0,.23,yt/2]);for(let Y of[.64,1.34])i.branch([B+Y,1.369,q+.612],[B+Y,2.828,q+.287],.015,.015,"#a28654");M(B,q,3.519,2.673,2.088,1.379,!1);let re=-9.92,ae=-17.941;i.tube(re,.608,ae,3.147,1.251,2.78,"#8d8372",8);for(let Y=0;Y<5;Y++){let H=2.516-Y*.192,K=1.028+Y*2.507;i.tube(re,K+1.161,ae,H*.83,2.386,H*.73,"#b68550",8),i.tube(re,K+1.873,ae,H,.253,H*.97,a,8),i.tube(re,K+2.182,ae,H*1.179,.724,H*.69,h,8);for(let $=0;$<8;$++){let le=Re*($+.5)/8,oe=T=>re+Math.sin(le)*T,E=T=>ae+Math.cos(le)*T;e.box(oe(H*.727),K+1.104,E(H*.727),.38,.804,.078,R,[0,le,0]),i.box(oe(H*.723),K+1.104,E(H*.723),.504,.955,.071,d,[0,le,0]);let C=Re*$/8,V=(T,_)=>[re+Math.sin(C)*H*T,K+_,ae+Math.cos(C)*H*T];i.branch(V(.69,2.543),V(1.166,1.911),.082,.069,y,5),i.branch(V(1.166,1.911),V(1.28,2.015),.069,.031,y,5),o||i.tube(oe(H*.88),K+1.756,E(H*.88),.035,.262,.046,v,6)}}i.tube(re,14.706,ae,.159,3.006,.017,v,8);for(let Y=0;Y<5;Y++)i.tube(re,13.567+.303*Y,ae,.513-Y*.073,.191,.408-Y*.056,h,8);i.ell(re,16.302,ae,.128,.198,.128,v);let de=Ut;for(let Y=0;Y<17;Y++){let H=-8.618+Y*.992;for(let K of[-1.22,-.54])Math.abs(H)<1.88||de(H,K)<-.05||i.box(H,de(H,K)+.015,K,.944,.084,.602,De("#9d9a86","#cabfa4",S()*.64),[0,S()*.022,.009])}for(let Y=0;Y<(o?32:80);Y++){let H=(S()>.5?1:-1)*(2.37+S()*8),K=4.4+S()*3.03-1.524,$=.102+S()*.244,le=Re*S();if(!(Ut(H,K)>-.704)){for(let oe=0;oe<9;oe++){let E=C=>[H+Math.sin(le+C*.632)*$,-.437+S()*.032,K+Math.cos(le+C*.632)*$];i.tri([H,-.446,K],E(oe),E(oe+1),De("#4d905c","#a5b65b",S()*.474))}if(Y%4===0){i.ell(H,-.381,K,.103,.081,.094,"#f2c775");for(let oe=0;oe<7;oe++){let E=oe*Re/7;i.ell(H+.082*Math.cos(E),-.359,K+.082*Math.sin(E),.112,.079,.071,oe%2?"#f5b7ac":"#fbe2d8",[0,-E,.41])}}}}for(let Y of[-1,1])for(let H=0;H<23;H++){let K=Y*(2.46+S()*7.36),$=-.011+S()*1.813,le=de(K,$);if(!(le<-.27)){H%4===0&&c(K,le-.11,$,S()*.4+.2);for(let oe=0;oe<5;oe++)i.ell(K+.15*S(),le-.04+S()*.09,$+.176*S(),.31,.17,.21,De("#275746","#9baf55",S()),[.18,S()*yt,.11])}}}var ei=Math.PI,fc=class{constructor(e){this.p=[],this.c=[],this.i=[],this.eco=e}shell(e,t,n,r){let s=this.p.length/3;for(let o=0;o<=t;o++)for(let l=0;l<e;l++){let c=n(l*Re/e,o),a=typeof r=="function"?r(l*Re/e,o,c):$n(r);if(this.p.push(...c),this.c.push(a.r,a.g,a.b),!o)continue;let h=s+(o-1)*e+l,d=s+(o-1)*e+(l+1)%e;this.i.push(h,d,h+e,d,d+e,h+e)}}rings(e,t,n=24,r=null){this.shell(this.eco?Math.max(10,Math.round(n*.65)):n,e.length-1,(s,o)=>{let[l,c,a,h=0,d=0]=e[o],u=[d+c*Math.sin(s),l,h+a*Math.cos(s)];return r?r(u,s,o):u},t)}oval(e,t,n,r,s,o,l,c=null,a=14){let h=this.eco?Math.max(8,Math.ceil(a*.67)):a,d=Math.max(6,Math.ceil(h*.66)),u=c&&new wt().setFromEuler(new Et(...c)),p=new U;this.shell(h,d,(m,v)=>{let f=(v/d-.5)*Math.PI,g=Math.max(.001,Math.cos(f));return p.set(Math.sin(m)*g*r,Math.sin(f)*s,Math.cos(m)*g*o),u&&p.applyQuaternion(u),[e+p.x,t+p.y,n+p.z]},l)}cord(e,t,n,r=.5,s=7,o=3){let l=new Ji(e.map(g=>new U(...g))),c=(e.length-1)*(this.eco?Math.max(1,o-1):o),a=l.getTangent(0),h=new U(Math.abs(a.x)<.8?1:0,Math.abs(a.x)<.8?0:1,0),d=new U,u=new U,p=new U,m=this.p.length/3,v=this.eco?Math.max(4,s-2):s;this.shell(v,c,(g,x)=>{let y=x/c;g===0&&(l.getTangent(y,a),l.getPoint(y,u),h.addScaledVector(a,-a.dot(h)).normalize(),d.crossVectors(h,a).normalize());let S=typeof t=="function"?t(y):t*pt(1,r,y);return p.copy(u).addScaledVector(h,Math.sin(g)*S).addScaledVector(d,Math.cos(g)*S).toArray()},n);let f=m+v*c;for(let g=1;g<v-1;g++)this.i.push(m,m+g+1,m+g,f,f+g,f+g+1)}mesh(){let e=new je;e.setAttribute("position",new Se(this.p,3)),e.setAttribute("color",new Se(this.c,3)),e.setIndex(this.i),e.computeVertexNormals(),e.computeBoundingSphere();let t=new qe(e,new pi({vertexColors:!0,roughness:.78,metalness:.015,side:rt}));return t.castShadow=!0,t.receiveShadow=!0,t.name="SageCarving",t}};function Gf(i,e){let t=e===0,n=e===1,r=e===2,s=e===3,o=["#534439","#22222a","#291b1b","#e0dbcc"][e],l=t?"#573a2f":s?"#a09893":o,c=["#d29463","#d9a16d","#d99a73","#dfb18f"][e],a="#3f271f",h=De(c,"#aa3a24",.22),d=De(c,"#70301d",.57),u=t?1.055:s?.937:1,p=r?1.03:.997,m=[[1.181,.02,.04,.097],[1.2,.082,.104,.102],[1.23,.135,.146,.08],[1.264,.167,.18,.064],[1.312,.19,.216,.037],[1.353,.213,.239,.024],[1.392,.233,.258,.016],[1.435,.253,.27,.008],[1.479,.256,.272,.002],[1.515,.258,.272,-.004],[1.552,.262,.28,0],[1.602,.266,.277,-.003],[1.666,.267,.272,-.013],[1.717,.252,.254,-.013],[1.772,.223,.234,-.022],[1.812,.181,.194,-.019],[1.843,.121,.135,-.019],[1.865,.06,.069,-.02],[1.87,.002,.002,-.02]],v=De(c,"#bd5339",.62);i.rings(m,(M,I,L)=>{let P=Math.max(0,Math.cos(M))**4,X=Math.exp(-(((Math.abs(L[0])-.162)/.056)**2+((L[1]-1.409)/.063)**2)),J=Math.exp(-(((Math.abs(L[0])-.096)/.085)**2+((L[1]-1.503)/.039)**2));return De(De(De(c,v,X),d,J*.31),d,(1-P)*.1+(I<4?.11:0))},44,(M,I,L)=>(M[0]*=u,M[2]*=p,(L===9||L===8)&&(M[2]-=.007*Math.pow(Math.cos(I),2)),s&&L>=5&&L<=7&&(M[0]*=.965),M));let f=i.cord.bind(i),g=i.oval.bind(i);for(let M of[-1,1]){let P=function(G,te,O=0){let N=1;for(;N<m.length-1&&te>m[N][0];)N++;let B=m[N-1],q=m[N],Z=(te-B[0])/(q[0]-B[0]),re=pt(B[3],q[3],Z)+pt(B[2],q[2],Z)*Math.sqrt(Math.max(0,1-(G*L/(pt(B[1],q[1],Z)*u))**2));return[G*L*M,te,re*p+O]},I=M*(u*.252+.01);g(I,1.434,.005,.052,t?.116:.092,.045,c,[0,M*.29,-M*.27]),g(I+M*.009,1.443,.041,.028,.06,.008,d,[0,M*.33,-M*.27]),f([[I,1.475,.051],[I+.017*M,1.458,.055],[I-.009*M,1.411,.051]],.008,c);let L=u*(.97+(r?.04:0)),X=t?.009:s?.015:0,J=[P(.024,1.545+X),P(.061,1.561+X,.006),P(.112,1.567+X+M*.003,.006),P(.161,1.562,.005),P(.203,1.542,-.001)];if(f(J,G=>.001+.012*Math.pow(Math.sin(Math.PI*G),.8)*(s?1.16:1),l),t?(f([P(.045,1.489,-.002),P(.088,1.477,.003),P(.127,1.476,.003),P(.171,1.49,-.003)],G=>.0012+.005*Math.sin(G*Math.PI),a),f([P(.052,1.508,-.004),P(.102,1.504,.001),P(.144,1.507),P(.169,1.514,-.003)],.0027,d)):(g(M*.102*L,1.486,.237*p,.054,.022,.016,"#e5c8a9",[0,M*.43,0],20),g(M*.097*L,1.49,.252*p,.021,.019,.008,r?"#4b3128":"#486269",[0,M*.33,0]),g(M*.097*L,1.491,.257*p,.015,.016,.006,"#2e201d"),g(M*.097*L-.005,1.498,.263*p,.0045,.0045,.0025,"#ffeacc",null,9),g(M*.097*L+.004,1.481,.264*p,.0025,.0021,.0014,"#dec28a",null,8),f([P(.041,1.484),P(.082,1.504,.006),P(.115,1.507,.006),P(.161,1.495,.004),P(.176,1.488)],G=>.001+.0048*Math.sin(Math.PI*G),a),f([P(.046,1.482),P(.094,1.462,.004),P(.138,1.466,.004),P(.166,1.485)],.0026,d),f([P(.033,1.502),P(.076,1.523,.003),P(.127,1.527,.003),P(.179,1.496)],G=>4e-4+.0015*Math.sin(G*ei),De(c,d,.7)),s&&f([P(.048,1.461),P(.092,1.451,.001),P(.139,1.451),P(.159,1.463)],.0018,De(c,d,.76))),s||t){for(let G=0;G<2;G++)f([P(.169,1.474-G*.012),P(.191,1.471-G*.014,.002),P(.204,1.472-G*.02)],.0019,d);f([P(.052,1.376),P(.089,1.342,.001),P(.103,1.302)],.002,d)}}let x=s?.014:r?.011:t?-.003:0,y=[[1.377,.021,.285],[1.386,.034,.302],[1.397,.048,.318+x],[1.408,.051,.324+x],[1.418,.047,.322+x],[1.438,.038,.308+x*.89],[1.469,.033,.295+x*.76],[1.499,.034,.287+x*.56],[1.523,.042,.279+x*.22],[1.537,.044,.277],[1.548,.045,.27],[1.558,.044,.255]];i.shell(30,y.length-1,(M,I)=>{let[L,P,X]=y[I],J=Math.cos(M),G=Math.sin(M),te=.265-(L<1.4?.017:0),O=J<0?.228:pt(te-.006,X,Math.pow(J,I<5?2.4:4.1));return[P*G,L,O]},(M,I)=>De(c,h,Math.exp(-(((I-3)/3)**2))*.95));for(let M of[-1,1])g(M*.03,1.395,.269,.021,.016,.025,h,[.13,M*.21,.21*M],20),g(M*.027,1.386,.294,.009,.003,.005,"#7b4532");let S=t?.011:r?.004:s?.007:.005,R=r?.006:0;if(g(0,1.313,.255+R,.048,.011,.008,"#bb6e54"),f([[-.071,1.329+S,.24+R],[-.041,1.325,.258+R],[0,1.322,.264+R],[.042,1.325,.258+R],[.071,1.328+S*.73,.24+R]],M=>.001+.0036*Math.sin(Math.PI*M),"#7e4435"),s)for(let M=0;M<2;M++)f([[-.104,1.646+M*.036,.241-M*.01],[0,1.641+M*.036,.269-M*.009],[.104,1.646+M*.036,.241-M*.01]],.0018,d);if(n){i.rings([[1.646,.264,.275,-.016],[1.661,.296,.302,-.012],[1.7,.293,.302,-.012],[1.77,.305,.299,-.012],[1.86,.294,.291,-.024],[1.93,.252,.264,-.04],[1.956,.01,.01,-.04]],o,32),i.rings([[1.854,.201,.206,-.105],[1.947,.221,.251,-.091],[2.024,.193,.215,-.102],[2.042,.12,.18,-.101],[2.044,.004,.004,-.1]],"#222934",32);for(let M of[1.674,1.744])i.rings([[M,.299,.305,-.012],[M+.011,.302,.305,-.012]],"#465357",32);g(0,1.714,.302,.027,.031,.012,"#d8bf72"),g(0,1.714,.312,.021,.025,.009,"#63998a");for(let M of[-1,1]){f([[.086*M,1.276,.179],[.077*M,1.171,.234],[.048*M,1.027,.269],[.022*M,.905,.304]],.066,"#272328",.031);for(let I=0;I<7;I++){let L=.012*I;f([[M*(.002+L),1.278,.24],[M*(.007+L),1.164,.277],[M*(.001+L*.33),1.025,.308],[M*(.005+L*.25),.906+I*.014,.354]],.014,I%2?"#352d2a":"#221e22",.04)}f([[M*.001,1.36,.267],[M*.049,1.354,.261],[M*.084,1.324,.242],[M*.108,1.24,.21]],I=>.002+.014*Math.sin(I*Math.PI),o),f([[M*.225,1.471,.059],[M*.177,1.337,.152],[M*.113,1.246,.201]],.025,o,.42),f([[M*.256,1.64,.025],[M*.23,1.534,.112],[M*.224,1.45,.09]],.03,o)}}if(r){let M=["#271e22","#452a22","#55352a","#322022"];g(0,1.746,.14,.188,.089,.11,o,null,22);for(let I of[-1,1]){for(let L=0;L<6;L++){let P=L/5,X=M[L%4];f([[I*(.025+.145*P),1.813+P*.043,.163-.221*P],[I*(.206+.068*P),1.761,.18-.279*P],[I*(.252+.04*P),1.653,.096-.251*P],[I*(.228+.121*P),1.459,.11-.285*P],[I*(.283+.067*P),1.313,.11-.19*P],[I*(.23+.104*P),1.135,.12-.123*P],[I*(.331+.047*P),1.019,.13-.162*P]],J=>(.043+P*.034)*(.68+Math.sin(ei*J)*.48),X,1,10,5)}for(let L=0;L<7;L++){let P=L/6;f([[.007*I,1.757+.088*P,.239-.213*P],[.119*I,1.817+.078*P,.198-.13*P],[I*(.247+.043*P),1.746+.084*P,.159-.175*P],[I*.253,1.62,.092]],X=>.035+.029*Math.sin(ei*X),M[L%4],1,10)}for(let L=0;L<5;L++){let P=1.612-L*.131;g(I*(.279+.009*L),P,.05,.074,.091,.118,M[L%4],[.24,-I*.2,.33]),f([[I*.229,P+.074,.104],[I*.305,P+.026,.159],[I*.331,P-.041,.108],[I*.287,P-.045,.112]],.012,"#644138",.17)}}g(0,1.569,-.147,.311,.345,.208,o)}if(s){g(0,1.647,-.125,.286,.262,.191,o,null,22),g(-.016,1.816,-.017,.214,.098,.206,o,[0,.08,.056],24);for(let M of[-1,1]){g(M*.23,1.672,-.045,.075,.172,.184,o,[0,M*.08,M*.24],22);for(let I=0;I<13;I++){let L=I/12,P=I%3===0?"#b5ae9f":I%3===1?"#ebe2cf":o;f([[M*.181,1.706+L*.106,.133-.103*L],[M*(.229+L*.04),1.706+.081*L,.128-.177*L],[M*(.279+.024*Math.cos(L*18)),1.637+.132*L,.067-.249*L],[M*(.263+.036*Math.sin(L*9)),1.542+.151*L,-.087-.167*L]],X=>.029*(1-X)+.004,P),I<7&&f([[M*(.001+.005*I),1.362,.263],[M*.041,1.35+I*.001,.262],[M*.071,1.342-I*.001,.249],[M*.087,1.333-I*.002,.238]],X=>.001+.0076*Math.sin(ei*X),P),I<7&&f([[M*.032,1.56+I*.002,.276],[M*.11,1.578+I*.002,.256],[M*.169,1.552+I*.002,.206]],X=>.001+.0027*Math.sin(ei*X),P)}for(let I=0;I<14;I++){let L=I/13;f([[M*(.174+.017*L),1.749+L*.031,.139-.085*L],[M*(.242+.011*L),1.748+L*.037,.099-.064*L],[M*(.276+.021*L),1.667+L*.056,.046-.076*L],[M*(.284+.033*L),1.622+L*.053,-.022-.112*L],[M*.28,1.546+L*.019,-.048-.183*L]],P=>.001+.008*Math.sin(P*ei),I%3===1?"#aeaca4":"#f7efe1")}}for(let M=0;M<20;M++){let I=M/19;f([[.173+.028*I,1.749,.141-.173*I],[.106,1.806+.096*I,.176-.193*I],[-.057,1.811+.095*I,.202-.203*I],[-.185,1.743+.072*I,.153-.143*I],[-.254,1.677,.062-.155*I]],L=>.002+.016*Math.sin(Math.PI*L),M%4===0?"#bbb5a2":M%2===0?"#f4f0de":"#ddd8c8",1,8,5)}for(let M=0;M<9;M++){let I=M/8;f([[.153,1.761,.165],[.086,1.801+.039*I,.211-.041*I],[-.033,1.792+.063*I,.228-.056*I],[-.161,1.75+.04*I,.196-.039*I],[-.228,1.69,.097]],L=>.001+.0056*Math.sin(ei*L),M%3===0?"#c9c1ad":M%3===1?"#f0e7d3":"#e0d7c7",1,6,5)}}}function Vf(i,e){let t=e===0,n=e===1,r=t||n,s=["#bd601d","#295761","#24313a","#354559"][e],o=["#853f21","#193941","#172228","#25303d"][e],l=["#e9b450","#98c4b4","#c3bc9c","#788389"][e],c=t?"#dda143":"#ece1c6",a=["#d29463","#d9a16d","#d99a73","#dfb18f"][e],h=i.oval.bind(i),d=i.cord.bind(i);h(0,.135,0,.657,.115,.471,r?"#a04728":"#5a372d",null,24);for(let u of[-1,1])h(u*.327,.305,.17,.348,.16,.283,o,[.13,-.4*u,-.085*u],20),h(u*.255,.3,.316,.306,.145,.183,s,[.1,-.35*u,.23*u],20);if(i.rings([[1.004,.138,.12,.018],[1.187,.117,.118,.032],[1.296,.122,.128,.029]],De(a,"#4c2116",.25),24),i.rings([[.23,.45,.29],[.395,.426,.289],[.54,.341,.254],[.74,.312,.236],[.956,.364,.226],[1.054,.399,.202],[1.136,.315,.17],[1.178,.171,.126],[1.163,.095,.107]],(u,p)=>De(s,o,.12+.24*(Math.cos(u*9+p*.26)+1)),44,(u,p,m)=>[u[0],u[1],u[2]+Math.cos(9*p+1.05-m*.14)*.011]),r){for(let u of[1,-1]){let p=[[u*.129,1.148,.079],[u*.112,1.063,.183],[u*.034,.945,.237],[-u*.092,.793,.24],[-u*.25,.591,.178]];u===-1&&p.splice(3,2,[-u*.046,.812,.17]),d(p,.061,c,.94,11);let m=p.map(([v,f,g],x)=>[v+u*.067,f-.017,g+.009+x*.001]);d(m,.066,t?u===-1?"#9e3618":"#c36b22":s,.9,12),d(m.map(([v,f,g])=>[v-u*.035,f-.019,g+.053]),.009,l,.89)}if(t){let u=[[.246,1.112,.08],[.275,1.016,.182],[.205,.867,.224],[.075,.748,.282],[-.11,.636,.286],[-.263,.567,.223]];for(let p=0;p<7;p++){let m=(p-3)/3;d(u.map(([v,f,g],x)=>[v+.079*m*(1-x/5),f+.074*m*(x/5),g+.016*Math.cos(m*ei)]),.035,p===0||p===6?"#c28a32":"#9d361a",.95)}for(let p=0;p<23;p++){let m=p/22*2.88+.13;h(.245*Math.cos(m),1.129-.41*Math.sin(m),.133+.213*Math.sin(m),.027,.027,.027,p%6?"#623722":"#b27b32",null,10)}d([[0,.695,.353],[0,.657,.378],[0,.578,.386]],.019,"#99502c",.45)}else i.rings([[.483,.385,.286],[.567,.35,.274]],"#51322c"),h(0,.528,.283,.086,.04,.019,"#bf9d58")}else{i.rings([[.62,.124,.029,.225],[.98,.139,.044,.207],[1.145,.154,.068,.164],[1.2,.076,.052,.097]],c,24);for(let u of[-1,1])d([[u*.17,1.134,.084],[u*.18,1.04,.179],[u*.107,.872,.225],[u*.025,.656,.275]],p=>.022+.038*Math.sin(Math.PI*p),o),d([[u*.188,1.134,.085],[u*.155,1.009,.22],[u*.105,.864,.281],[u*.014,.669,.297]],.006,l,.8),e===2?(h(u*.096,1.107,.219,.103,.138,.033,c,[-.34,.17*u,u*.16],20),d([[u*.017,1.181,.19],[u*.036,1.041,.267],[u*.078,.88,.289]],.034,c,.72)):h(u*.057,1.082,.248,.079,.042,.042,"#824036",[0,-u*.18,-u*.178]);e===3&&h(0,1.075,.263,.038,.034,.042,"#643833");for(let u=0;u<3;u++)h(-.044,.63+u*.099,.288,.015,.015,.011,"#a98c54")}for(let u of[-1,1]){let p=.493+(u>0?.012:0);h(u*.404,.839,.083,.174,.336,.183,s,[.174,0,.29*u],24);let m=e===2&&u>0||e===3&&u<0,v=[u*.47,.672,.142],f=t?[u*.355,.677,.312]:[u*.426,.669,.296],g=t?[u*.137,.812,.409]:m?[u*.274,.706,.412]:[u*.264,.622,.423],x=i.eco?10:12;if(d([v,f,g],S=>r?.165-.01*S:.146-.045*S,(S,R)=>R===x-2?De(s,l,.65):R===x?$n(o):De(s,o,.16*(1+Math.cos(S*5+R*.15))),.88,18,6),t){d([[u*.208,.769,.392],[u*.174,.788,.405],[u*.138,.816,.419]],.122,c,.86,16),d([[u*.137,.808,.412],[u*.058,.864,.441]],.056,a,.88,12),h(u*.044,.921,.449,.046,.094,.067,a,[.01,0,u*.24],20);for(let S=0;S<4;S++){let R=.407+S*.029,M=[.125,.137,.123,.089][S];d([[u*.039,.956,R],[u*.028,.989+M*.38,R],[u*.015,.965+M,R-.002]],.016,a,.84,8),h(u*.015,.965+M,R-.002,.014,.014,.014,a)}d([[u*.077,.882,.439],[u*.073,.92,.402],[u*.047,.965,.374]],.022,a,.72,8);continue}if(m){let S=[u*.192,.721,.503];d([[u*.325,.695,.375],[u*.266,.708,.438],[u*.237,.708,.458]],.084,c,.89,17),d([[u*.263,.705,.437],S],.057,a,.93,12),h(...S,.063,.058,.07,a,[0,u*.37,-.76*u],17);for(let R=0;R<4;R++){let M=.153+R*.021,I=.755-R*.021;d([[u*M,I,.532],[u*(M-.032),I-.009,.562],[u*(M-.027),I-.046,.546]],.0155,a,.88,8)}if(d([[u*.177,.736,.486],[u*.127,.722,.498],[u*.124,.705,.533]],.022,a,.69,8),e===2){d([[.155,.66,.536],[.132,.82,.522]],.013,"#c48a30",.92);let R=[];for(let M=0;M<=18;M++)R.push([.123+.083*Math.cos(Re*M/18),.9+.083*Math.sin(Re*M/18),.521]);d(R,.007,"#d6a443",1,6,2),h(.123,.9,.521,.081,.08,.005,"#689998",null,24),h(.099,.944,.527,.022,.005,.004,"#eaeac0",[0,0,.47])}else d([[-.078,.553,.652],[-.139,.715,.526],[-.226,.909,.391]],.01,"#33251e",.92),d([[-.078,.553,.652],[-.093,.591,.619]],.005,"#b88d46",2.12),d([[-.195,.842,.444],[-.199,.854,.431]],.013,"#efc362",1);continue}let y=[u*.178,.589,p];d([[u*.312,.622,.395],[u*.279,.619,.429],[u*.222,.603,.457]],r?.116:.081,c,.82,17),d([[u*.251,.615,.432],[u*.22,.604,.452]],r?.106:.073,r?l:c,.93,19),d([[u*.24,.6,.447],y],.058,a,.93,12),h(...y,.081,.046,.069,a,[0,u*.37,.082*u],18);for(let S=0;S<4;S++){let R=u*(.125+S*.034),M=p+.025-.009*S;d([[R,.582,M],[R-.015*u,.566,M+.042],[R-.029*u,.541,M+.077-(S>2?.021:0)]],.018,a,.78,8),h(R-.029*u,.541,M+.077-(S>2?.021:0),.014,.013,.015,a)}d([[u*.139,.594,p-.033],[u*.09,.578,p-.015],[u*.065,.552,p+.008]],.023,a,.75,8)}}function $u(i,e){let t=new fc(e);return Vf(t,i),Gf(t,i),t.mesh()}var nn=Math.PI;function to(i,e,t,n,r,s,o,l,c){let a=document.createElement("canvas");a.width=o,a.height=l;let h=a.getContext("2d");c(h,o,l);let d=new kt(a);d.colorSpace=nt;let u=new qe(new ht(r,s),new at({map:d,toneMapped:!1}));return u.position.set(e,t,n),i.add(u),u}function Qu(i,e,t,n,r){let s=xt(813+n),o=n<2;i.fillStyle=r?"#081f33":"#eec897",i.fillRect(0,0,e,t);let l=i.createLinearGradient(0,0,0,t);if(l.addColorStop(0,r?"#102445":["#81aaae","#67a7ac","#658996","#8599b0"][n]),l.addColorStop(.63,r?"#536480":["#ffebc2","#e6ecc8","#eeb890","#ffdbc4"][n]),l.addColorStop(.81,r?"#435b66":"#efd6b8"),l.addColorStop(1,r?"#1c3b46":"#517175"),i.fillStyle=l,i.fillRect(0,0,e,t),r)for(let u=0;u<160;u++)i.fillStyle="rgba(234,238,255,"+(.22+s()*.72)+")",i.beginPath(),i.arc(s()*e,s()*t*.6,.34+s()*1.41,0,Re),i.fill();let c=.7*e,a=.295*t,h=i.createRadialGradient(c,a,0,c,a,t*.32);h.addColorStop(0,r?"#bcd5f4b3":"#fff8d8e8"),h.addColorStop(1,r?"#709abb00":"#ffce7000"),i.fillStyle=h,i.fillRect(0,0,e,t),i.beginPath(),i.arc(c,a,t*.065,0,Re),i.fillStyle=r?"#dfedff":"#fffae8",i.fill();let d=r?["#425779","#384e65","#283f59","#1a3543"]:["#d9bf9e","#a3a790","#748e83","#426563"];for(let u=0;u<4;u++){i.beginPath(),i.moveTo(0,t);let p=s()*Re;for(let m=0;m<=e;m+=3){let v=o?1:.62,f=(.46+u*.078+v*(.087*Math.sin(p+m*.013)+.04*Math.cos(1.34*p+m*.026)+.021*Math.sin(m*.064+p)+s()*.008))*t;i.lineTo(m,f)}i.lineTo(e,t),i.closePath(),i.fillStyle=d[u],i.fill()}if(n===0){i.fillStyle=r?"#142a3f":"#426365";let u=e*.255;for(let p=0;p<5;p++){let m=t*(.602-p*.056),v=t*(.063-p*.0073);i.fillRect(u-v*.67,m,v*1.34,t*.059),i.beginPath(),i.moveTo(u-v,m),i.lineTo(u-v*1.21,m-t*.014),i.quadraticCurveTo(u,m-t*.002,u+v*1.21,m-t*.014),i.lineTo(u+v,m),i.lineTo(u+v*.68,m+4),i.lineTo(u-v*.68,m+4),i.closePath(),i.fill(),i.fillStyle=r?"#f6c376":"#ffe2a9";for(let f=-1;f<2;f++)i.fillRect(u+v*.37*f-2.5,m+t*.009,5,t*.018);i.fillStyle=r?"#142a3f":"#426365"}i.fillRect(u-2,t*.33,4,t*.059),i.beginPath(),i.arc(u,t*.33,5,0,Re),i.fill()}if(!o){if(i.fillStyle=r?"#213b51":"#7ea5a7",i.fillRect(0,t*.681,e,t*.319),n===2)for(let u=0;u<12;u++){let p=u*e/12,m=t*(.395+s()*.176),v=e/12-3;i.fillStyle=r?u%2?"#2a3649":"#344257":u%2?"#96594a":"#9f7557",i.fillRect(p,m,v,t*.682-m);for(let f=0;f<4;f++)i.fillRect(p+f*7,m-9*(1+f),v-f*14,10);i.fillStyle=r?"#deb675":"#ffdd9b";for(let f=0;f<3;f++){for(let g=0;g<3;g++)s()>.33&&i.fillRect(p+9+f*17,m+g*24+10,8,15);i.fillStyle=r?"#e8bd8750":"#ffdda840",i.fillRect(p+9+f*17,t*.689,8,s()*100+9)}}else{let u=e*.205,p=t*.636;i.fillStyle=r?"#142937":"#47676b",i.beginPath(),i.moveTo(0,p-34),i.lineTo(u+18,p-12),i.lineTo(u+84,p+43),i.lineTo(0,p+42),i.fill();for(let m=0;m<5;m++)i.fillStyle=m%2===0?r?"#9e9da6":"#f8eace":"#a94831",i.fillRect(u-17+m*1.35,p-28-m*22,34-m*2.7,23);i.fillStyle="#ffdf83",i.fillRect(u-10,p-131,20,17),i.fillStyle="#3d4450",i.fillRect(u-13,p-138,26,8),i.fillStyle=r?"#e6ccb6":"#fff1ce",i.beginPath(),i.moveTo(.766*e,.732*t),i.lineTo(.82*e,.65*t),i.lineTo(.816*e,.732*t),i.fill()}for(let u=0;u<270;u++)i.fillStyle=r?"#759cb144":"#ddefd56e",i.fillRect(s()*e,t*(.68+s()*.32),s()*51,1+s()*2)}if(n===1)for(let u=0;u<8;u++){i.save(),i.translate(u%2?e*.91:e*.13,t),i.rotate((s()-.5)*.47),i.fillStyle=r?"#1c4244":"#376548",i.globalAlpha=.8;for(let p=0;p<7;p++){i.fillRect(-3,-p*128,7,126);for(let m=0;m<5;m++)i.save(),i.translate(0,-p*128),i.rotate((1.2*s()+.4)*(m%2?1:-1)),i.beginPath(),i.ellipse(0,-39,4,44,0,0,Re),i.fill(),i.restore()}i.restore()}else{i.strokeStyle=r?"#b4cad8":"#657c6e",i.lineWidth=3;for(let[u,p]of[[.33,.34],[.27,.3],[.245,.371]])i.beginPath(),i.moveTo(u*e-13,p*t-6),i.lineTo(u*e,p*t),i.lineTo(u*e+16,p*t-8),i.stroke()}}function ed(i,e,t,n,r,s,o,l,c="#d8b062"){i.box(e,t,n,r-.026,s-.017,o-.014,"#e7cf9f");for(let a of[-1,1])i.box(e,t+s*.5*a,n,r,.014,o,l);i.box(e-r*.5,t,n,.021,s,o,l),i.box(e,t,n+o/2,r,s,.012,l);for(let a of[-.39,-.31,.3,.39])i.box(e+a*r,t,n+o/2+.009,.009,s,.005,c)}function Hf(i,e,t,n){let l="#ce8b37",c="#483831",a=new Ct(951),h;function d(p,m,v,f,g,x,y,S=Re,R=36){let M=I=>[m+Math.sin(I)*g,v+Math.cos(I)*g,f];for(let I=0;I<R;I++)p.branch(M(S*I/R),M(S*(I+1)/R),x,x,y,6)}if(e===0){t.ell(-.63,.535+.035,.03,.247,.053,.185,"#af3f2a",[0,.08,0],0,!0),t.tube(-.63,.535+.066,.03,.212,.028,.202,l,18),t.ell(-.63,.535+.173,.03,.202,.155,.147,"#b46836",[0,-.24,0],0,!0),t.ell(-.63,.535+.194,.03+.128,.16,.013,.018,"#452717",[0,-.24,0]);for(let p of[-1,1])t.ell(-.63+p*.127,.535+.191,.03+.117+p*.027,.033,.031,.023,"#572b1d"),t.ell(-.63+p*.056,.535+.302,.03,.075,.048,.051,"#7f412a");for(let p=0;p<7;p++){let m=nn*(p-3)/8;t.ell(-.63+.088*Math.sin(m),.535+.138+.047*Math.cos(m),.03+.131,.006,.005,.007,"#efb474")}a.branch([-.016,.008,.013],[.337,.088,.015],.014,.009,"#905531",8),a.ell(.344,.091,.018,.049,.045,.045,"#e8c69c",void 0,0,!0),h=[-.63-.363,.535+.326,.03],t.tube(-.63-.36,.535+.159,.03,.026,.327,.021,c,9),t.tube(-.63-.36,.535+.023,.03,.072,.046,.059,l,9),t.tube(-.63-.36,.535+.321,.03,.044,.038,.036,l,9)}else if(e===1){t.box(-.63,.535+.033,.03,.417,.066,.264,c,[0,.25,0]),t.tube(-.63-.046,.535+.064,.03,.112,.003,.112,"#292921",21),t.tube(-.63-.046,.535+.069,.03,.081,.002,.081,"#111e25",21),t.box(-.63+.105,.535+.077,.03+.004,.056,.018,.193,"#1f292a",[0,.24,0]);for(let p=0;p<5;p++)t.box(-.63+.081+p*.008,.535+.088,.03-.07+p*.028,.024,.004,.008,l,[0,.3,0]);a.branch([0,0,0],[-.173,.33,-.012],.014,.013,"#bd753c",10),a.branch([-.18,.339,-.012],[-.191,.37,-.014],.014,.014,l),a.branch([0,0,0],[.03,-.055,.001],.018,.006,"#d5b587",8),a.branch([.025,-.045,.001],[.043,-.079,.001],.009,.001,"#181c20",8),h=[-.63-.08,.535+.152,.03],t.tube(-.63-.219,.535+.182,.03-.041,.02,.36,.021,c,9),t.tube(-.63-.219,.535+.028,.03-.041,.066,.048,.051,l,9),t.branch([-.63-.219,.535+.335,.03-.041],[-.63-.161,.535+.333,.03],.016,.01,l,7)}else if(e===2){t.box(-.63,.535+.028,.03,.43,.057,.24,c),t.box(-.63,.535+.071,.03,.286,.032,.169,l),t.tube(-.63,.535+.172,.03,.035,.171,.026,l,12),d(t,-.63,.535+.347,.03,.194,.014,c);for(let p=0;p<12;p++){let m=Re*p/12;t.ell(-.63+.18*Math.sin(m),.535+.347+.18*Math.cos(m),.03+.013,.006,.006,.006,l)}d(a,0,0,0,.156,.012,l),a.tube(0,0,0,.149,.015,.149,"#609a9c",36,[nn/2,0,0]),a.ell(-.066,.076,.016,.041,.009,.006,"#ddf3d7",[0,0,.69]),a.branch([-.154,0,0],[.154,0,0],.003,.003,"#c9dfbb"),h=[-.63,.535+.347,.03]}else{for(let p=0;p<3;p++){let m=p*Re/3;t.branch([-.63+.169*Math.cos(m),.535,.03+.15*Math.sin(m)],[-.63,.535+.249,.03],.019,.014,c),t.tube(-.63+.169*Math.cos(m),.535+.014,.03+.15*Math.sin(m),.026,.033,.023,l,8)}t.tube(-.63,.535+.278,.03,.048,.107,.026,l,11),a.tube(0,0,0,.042,.46,.071,l,16,[0,0,1.16]),a.tube(-.213,.092,0,.081,.035,.081,c,16,[0,0,1.16]),a.tube(-.232,.1,0,.064,.006,.064,"#4d7483",16,[0,0,1.16]),a.tube(.211,-.092,0,.056,.025,.056,c,16,[0,0,1.16]),a.tube(.247,-.107,0,.034,.066,.034,l,15,[0,0,1.16]),h=[-.63,.535+.335,.03]}let u=a.mesh(i.scene,new pi({vertexColors:!0,roughness:.42,metalness:.12}),!0,!0);u.name="SageDeskObject",u.position.set(...h),i.object=u,i.objectBase=u.position.clone(),i.anchors.object=[-.63,.535+[.2,.17,.32,.29][e],.03,.258]}function td(i,e,t,n){let{scene:r}=i,s=e<=1,o=e===0,l=e===1,c=xt(354+e),a=new Ct(513),h=new Ct(336),d=i.glows=[],u=["#773a23","#714537","#563322","#52342a"][e],p="#be965a",m=["#53917a","#869d87","#6d88a2","#cb9d5e"][e],v=["#c28246","#a9997b","#7b5b46","#45625f"][e],f=["#8b4027","#356662","#40636c","#a94938"][e],g="#422a21",x="#f2d9a4";r.background=new Ce(t?"#1d2733":"#ac7d52");let y=new mn(t?"#ffd3a2":"#ffe6c0",t?2.12:2.29);y.position.set(-1.44,2.36,1.33),y.target.position.set(.15,.72,-.6),y.castShadow=!n,y.shadow.mapSize.set(1024,1024),Object.assign(y.shadow.camera,{left:-2.31,right:2.31,top:2.45,bottom:-2.17,near:.68,far:9}),y.shadow.camera.updateProjectionMatrix(),y.shadow.bias=-38e-5,y.shadow.normalBias=.01;let S=new mn(t?"#a9cfff":"#ffdc9a",t?2.25:2.49);S.position.set(1.9,2.82,-2.22),r.add(y,y.target,S,new mi(t?"#c5c3df":"#ffe4d0","#d59c70",t?.96:1.21));let R=new mn("#c5daf9",t?.67:.97);R.position.set(2,.95,1.18),r.add(R);for(let O=0;O<27;O++){let N=-3.91+O*.3;a.box(N,-.063,0,.294,.122,7,De(u,"#bd8050",c()*.55))}a.box(0,3.51,0,7.91,.176,6.8,g),a.box(0,1.74,-2.88,7.86,3.5,.16,v);for(let O of[-1,1]){a.box(3.52*O,1.72,0,.16,3.47,6.2,v);for(let N of[-2.6,-.64,1.8])a.box(3.33*O,1.72,N,.2,3.46,.2,u);for(let N of[.18,.58,2.9,3.2])a.box(3.36*O,N,.1,.14,.154,5.79,u)}for(let O of[.15,.48,2.93,3.17])a.box(0,O,-2.7,7.37,.14,.17,u);for(let O of[-1.87,-.33,1.14])a.box(0,3.21,O,7.1,.24,.183,u);for(let O of[-2.97,-1.265,1.265,2.97]){a.tube(O,1.67,-2.61,.119,3.43,.12,u,10);for(let N of[.2,.35,2.87,3.04])a.tube(O,N,-2.61,.147,.073,.146,p,10)}if(s){if(o){for(let N of[-1,1]){let B=N*1.994;a.box(B,1.686,-2.769,1.291,2.44,.084,"#28413d");for(let q of[-1,1]){let Z=B+.485*q;a.box(Z,1.651,-2.687,.035,2.53,.062,p),a.box(Z+.093*q,1.651,-2.681,.028,2.53,.058,"#72462b");for(let re=0;re<11;re++)a.box(Z+.049*q,.526+re*.224,-2.659,.103,.103,.021,u,[0,0,nn/4]),a.box(Z+.049*q,.526+re*.224,-2.642,.037,.037,.015,"#bc9255",[0,0,nn/4])}}for(let N=0;N<3;N++)a.box(0,2.961+N*.114,-2.395,6.62,.095,.22,N===1?p:u);for(let N=-8;N<=8;N++){let B=N*.364;a.box(B,3.023,-2.249,.153,.153,.042,"#29544c",[0,0,nn/4]),a.box(B,3.023,-2.219,.079,.079,.046,p,[0,0,nn/4])}}let O=to(r,0,1.765,-2.655,2.37,2.37,768,768,(N,B,q)=>{N.save(),N.beginPath(),N.arc(B/2,q/2,B/2,0,Re),N.clip(),Qu(N,B,q,e,t),N.restore()});O.material.alphaTest=.45;for(let N=0;N<3;N++){let B=[1.19,1.09,1.235][N],q=[.065,.012,.024][N];for(let Z=0;Z<64;Z++){let re=ae=>[Math.sin(ae*Re/64)*B,1.765+Math.cos(ae*Re/64)*B,-2.56];a.branch(re(Z),re(Z+1),q,q,N===0?u:p,7)}}for(let N of[-1,1]){for(let B of[.8,.91,.97]){let q=2*Math.sqrt(1.3456-B*B);a.box(B*N,1.765,-2.55,.034,q,.04,u)}for(let B=-3;B<=3;B++)a.box(.91*N,1.765+B*.198,-2.54,.27,.027,.044,u);to(r,1.973*N,1.651,-2.661,.716,2.11,256,762,(B,q,Z)=>{if(B.fillStyle=l?"#d6c8aa":"#f1d9a8",B.fillRect(0,0,q,Z),B.strokeStyle="#a58855",B.lineWidth=3,B.strokeRect(19,17,q-38,Z-34),o){B.lineWidth=1,B.strokeRect(24,22,q-48,Z-44),B.fillStyle="#aa925369",B.strokeStyle="#b69e63",B.lineWidth=1.3;for(let de=-3;de<=3;de++)B.beginPath(),B.moveTo(128,712),B.quadraticCurveTo(119+de*23,664,128+de*24,623+Math.abs(de)*16),B.quadraticCurveTo(167+de*21,673,128,712),B.fill(),B.stroke()}let re=o?N<0?"\u677E\u98CE\u5165\u5EA7":"\u660E\u6708\u5728\u5FC3":N<0?"\u77E5\u884C\u5408\u4E00":"\u4E8B\u4E0A\u78E8\u70BC";B.font="bold 114px KaiTi, STKaiti, SimSun, serif",B.textAlign="center",B.fillStyle="#3e3932",[...re].forEach((de,Y)=>B.fillText(de,128,142+117*Y));let ae=o&&N===1?175:46;B.fillStyle="#a74128",B.fillRect(ae,532,48,48),B.font="36px SimSun, serif",B.fillStyle="#f2e2bb",B.fillText("\u6797",ae+24,569)});for(let B of[.57,2.721])a.tube(1.973*N,B,-2.651,.043,.866,.042,u,9,[0,0,nn/2])}}else{to(r,0,1.754,-2.662,2.421,2.38,768,768,(O,N,B)=>Qu(O,N,B,e,t));for(let O=0;O<7;O++){let N=-1.204+O*.401;O!==3&&a.box(N,1.756,-2.589,O%2?.033:.064,2.469,.061,u),O!==1&&O!==3&&O!==5&&a.box(0,1.756+N,-2.579,2.421,.061,.062,u)}a.box(0,.55,-2.58,2.65,.15,.42,u);for(let O of[-1,1]){let N=2.167*O;a.box(N,1.564,-2.622,1.52,2.93,.23,g);for(let B of[-.754,.754])a.box(N+B,1.531,-2.383,.106,3.06,.45,u);for(let B=0;B<5;B++){let q=.215+.544*B;a.box(N,q,-2.41,1.52,.085,.45,u);for(let Z=0;Z<13;Z++){let re=.244+c()*.19,ae=N-.642+Z*.108,de=["#703528","#3c5241","#475269","#965130","#6d4132","#85745c"][(Z+B*2)%6];a.box(ae,q+re/2+.041,-2.386,.097,re,.29,de);for(let Y of[.05,re-.05])a.box(ae,q+Y+.04,-2.23,.09,.016,.017,p)}}}}for(let O of[-1,1]){let N=1.626*O,B=-1.765;a.box(N,.47,B,.83,.114,.62,u);for(let re of[-1,1])for(let ae of[-1,1])a.box(N+re*.335,.235,B+ae*.226,.076,.463,.077,g);if(O<0){a.tube(N,.656,B,.116,.254,.169,m,12),a.tube(N,.827,B,.17,.105,.074,m,12),a.tube(N,.949,B,.076,.156,.063,m,12);for(let re=0;re<7;re++){let ae=[N+.334+.14*(c()-.5),1.196+.13*c(),B+.35*(c()-.5)];a.branch([N,.987,B],ae,.012,.005,"#3c6242",6);for(let de=0;de<4;de++){let Y=.46+de*.104;a.ell(pt(N,ae[0],Y)+(de%2?.061:-.061),pt(.987,ae[1],Y),pt(B,ae[2],Y),.114,.031,.053,De("#3a5941","#91a55b",c()),[0,de*.31,de%2?.41:-.41])}if(re%2===0)for(let de=0;de<6;de++)a.ell(ae[0]+.048*Math.sin(de*1.047),ae[1],ae[2]+.048*Math.cos(de*1.047),.04,.039,.035,l?"#e3a49c":"#ead3a3")}}else{for(let re=0;re<3;re++)ed(a,N,.58+re*.095,B,.57,.077,.339,[f,"#425059","#775439"][re]);a.tube(N,.853,B,.077,.104,.143,m,11),a.tube(N,.911,B,.147,.022,.158,p,10),o?(a.branch([N,.885,B],[N-.07,1.178,B],.006,.005,g),h.ell(N-.07,1.182,B,.007,.009,.007,"#ed863e")):a.ell(N,.98,B,.068,.088,.072,"#c3683b")}let q=(s?1.068:1.31)*O,Z=-1.24;a.tube(q,2.797,Z,.009,1.07,.01,p,6);for(let re of[2.048,2.434])a.tube(q,re,Z,.139,.039,.134,u,10);if(s){h.ell(q,2.247,Z,.157,.222,.157,t?"#ffc669":"#ffdb8b",void 0,0,!0);for(let re=-2;re<3;re++){let ae=.149*Math.sqrt(1-(re*.28)**2);a.tube(q,2.247+re*.062,Z,ae,.008,ae,"#a66a3a",12)}if(a.tube(q,1.948,Z,.026,.17,.011,"#b23921",6),o){for(let re=0;re<8;re++){let ae=Re*re/8,de=Y=>[q+.156*Math.cos(Y)*Math.sin(ae),2.247+.224*Math.sin(Y),Z+.156*Math.cos(Y)*Math.cos(ae)];for(let Y=0;Y<7;Y++)a.branch(de(-1.17+Y*.334),de(-1.17+(Y+1)*.334),.005,.005,"#9e5d30",4)}for(let re of[-1,1])a.tube(q,2.247+re*.203,Z,.116,.02,.116,p,8);a.tube(q,1.801,Z,.021,.187,.036,"#a03524",7),a.ell(q,1.901,Z,.036,.035,.036,p)}}else{h.tube(q,2.247,Z,.139,.352,.113,x,10),a.tube(q,2.44,Z,.21,.11,.053,p,8);for(let re=0;re<4;re++){let ae=Re*re/4;a.tube(q+.126*Math.sin(ae),2.25,Z+.126*Math.cos(ae),.012,.407,.013,g,5)}}d.push([q,2.247,Z,1.11])}let M=$u(e,n);M.position.z=-.61,r.add(M),i.anchors.sage=[0,1.344,-.59,.58],a.box(0,.003,.09,3.45,.019,2.84,f);for(let O=0;O<3;O++){let N=O*.052;for(let B of[-1,1])a.box(B*(1.63-N),.018,.09,.019,.009,2.74-N*2,p),a.box(0,.018,B*(1.335-N)+.09,3.27-N*2,.009,.019,p)}a.box(0,.438,.257,2.21,.079,1.08,g),a.box(0,.495,.257,2.25,.072,1.093,u),a.box(0,.463,.805,2.154,.009,.008,p),a.box(0,.537,.216,.425,.007,.992,l?"#426952":"#c6a265");for(let O of[-1,1]){for(let N of[-1,1]){let B=.94*O,q=.256+.399*N;a.box(B,.207,q,.11,.393,.114,u),a.box(B,.064,q,.145,.087,.145,g),a.beam([B,.231,q],[B-.2*O,.404,q],.082,.052,u),a.box(B,.136,q,.118,.025,.121,p)}a.box(O*.192,.541,.216,.011,.006,.992,"#ebd497")}let I=.595,L=.678,P=.174,X=[[.088,-.108],[.145,-.068],[.162,-.022],[.154,.032],[.127,.067],[.086,.088]];for(let O=1;O<X.length;O++){let[N,B]=X[O-1],[q,Z]=X[O];a.tube(I,L+(B+Z)*.5,P,N,Z-B+.001,q,m,22)}a.tube(I,L-.108,P,.093,.051,.102,m,16),a.tube(I,L+.091,P,.089,.035,.101,p,18),a.tube(I,L+.12,P,.102,.023,.072,m,23),a.tube(I,L+.139,P,.073,.015,.03,m,23),a.ell(I,L+.16,P,.034,.032,.032,p),a.branch([I-.069,L-.013,P],[I-.212,L+.022,P],.059,.025,m,8),a.branch([I-.212,L+.022,P],[I-.248,L+.093,P],.026,.022,m,8);for(let O=0;O<14;O++){let N=B=>[I+.082+.153*Math.sin(B*nn/14),L+.088*Math.cos(B*nn/14),P];a.branch(N(O),N(O+1),.016,.016,m,7)}for(let O=0;O<24;O++){let N=Re*O/24;a.ell(I+.157*Math.cos(N),L+.003,P+.157*Math.sin(N),.008,.014,.008,s?x:p)}for(let O of[-1,1])for(let N=0;N<12;N++){let q=.145+N*.053;a.ell(O*.157,.542,q,.018,.0015,.007,p,[0,O*.76,0]),a.ell(O*.127,.542,q,.018,.0015,.007,x,[0,-O*.76,0])}for(let O=0;O<8;O++){let N=O*Re/8;a.ell(.049*Math.cos(N),.543,.388+.049*Math.sin(N),.034,.002,.012,s?x:f,[0,-N,0])}a.ell(0,.543,.388,.014,.002,.014,u);let J=o?[[.273,.558],[-.287,.335]]:l?[[.361,.534],[-.348,.595]]:[[.34,.589],[-.397,.532]];for(let[O,N]of J){a.tube(O,.548,N,.113,.024,.127,m,18),a.tube(O,.604,N,.054,.096,.085,"#ede3b9",24),a.tube(O,.649,N,.087,.009,.087,p,24),a.tube(O,.654,N,.082,.003,.082,"#ad6230",24),h.ell(O-.026,.657,N-.035,.018,.001,.004,x);for(let B=0;B<12;B++){let q=B*Re/12;a.ell(O+.074*Math.sin(q),.62,N+.074*Math.cos(q),.006,.01,.006,m)}}if(o){for(let N=0;N<12;N++){let B=Re*(N+.5)/12,q=(Z,re)=>[I+.158*Math.sin(Z),L+re,P+.158*Math.cos(Z)];for(let Z of[-1,1])a.branch(q(B,.031),q(B+Z*.134,.006),.002,.003,x,5),a.branch(q(B+Z*.134,.006),q(B,-.033),.003,.002,x,5)}let O=to(r,-.781,.627,.589,.208,.09,288,118,(N,B,q)=>{N.fillStyle="#e4c796",N.fillRect(0,0,B,q),N.strokeStyle="#8f7048",N.lineWidth=3,N.strokeRect(9,9,B-18,q-18),N.textAlign="center",N.textBaseline="middle",N.font="bold 68px KaiTi,STKaiti,serif",N.fillStyle="#3f2917",N.fillText("\u822C\u82E5\u54C1",144,60)});O.rotation.x=-Math.PI*.5}l&&Yu(i,a,t,n),s||ju(i,a,e,t,n),i.anchors.tea=[.427,.664,.34,.326];let G=l?-.773:-.712;ed(a,G,.58,.499,.489,.078,.323,l?"#284e68":"#5b3937"),a.tube(G-.008,.64,.509,.026,.34,.026,"#dfc99e",10,[0,.04,nn/2]),a.tube(G-.008,.64,.509,.028,.045,.028,f,10,[0,.04,nn/2]),Hf(i,e,a,h);let te=a.mesh(r,new Xt({vertexColors:!0,side:rt}),!0,!0);if(te.name="InnerHall",h.mesh(r,new at({vertexColors:!0,toneMapped:!1}),!1,!1),!i.soft){let O=[];for(let q=0;q<(n?22:48);q++)O.push(0,0,0);let N=new je;N.setAttribute("position",new Se(O,3));let B=new fn(N,new Yn({transparent:!0,color:"#ffe6b3",opacity:.06,size:.024,depthWrite:!1,blending:Vt}));if(B.frustumCulled=!1,i.incense=B,r.add(B),o&&!n){let q=new je,Z=new Float32Array(192);for(let ae=0;ae<64;ae++)Z[ae*3]=ae/64;q.setAttribute("position",new Rt(Z,3));let re=new fn(q,new gt({transparent:!0,depthWrite:!1,blending:Vt,uniforms:{time:{value:0},scale:{value:1}},vertexShader:`uniform float time,scale;varying float lum;
        void main(){
          float h=fract(position.x+time*.22);
          float wav=sin(h*14.-time*1.1)+.56*cos(h*19.+time*.8);
          vec3 p=vec3(1.556+wav*.047*h,1.18+.72*h,-1.765+.036*h*sin(h*13.+time*.61));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(scale*(.027+.153*h)/max(.1,-mv.z),1.,42.);
          lum=sin(h*3.14159)*.12*(1.-h);
        }`,fragmentShader:"varying float lum;void main(){float a=length(gl_PointCoord-.5);gl_FragColor=vec4(.91,.95,1.,lum*(1.-smoothstep(.03,.5,a)));}"}));re.name="TempleIncense",re.frustumCulled=!1,i.wisp=re,r.add(re)}}}var dr=new Set(["tea","room","object","sage","paper","letter"]),Wf=new Set(["path","door","air","trees","wall","stele","court",...dr]),nd=i=>Array.isArray(i)?i.slice(0,12).map(e=>Number.isInteger(e)&&e>=0&&e<=3?e:null):[],id=i=>Number.isInteger(i)&&i>=0&&i<4?i:0,ur=i=>Number.isFinite(i)?i:0;function mc(i){if(!i)return;let e=new Set,t=new Set,n=new Set;i.scene.traverse(r=>{r.geometry&&t.add(r.geometry),r.material&&e.add(r.material),r.material?.map&&n.add(r.material.map),r.shadow?.dispose()}),i.scene.clear();for(let r of t)r.dispose();for(let r of e)r.dispose();for(let r of n)r.dispose()}function jf(i,e){let t=[],n=[];for(let[o,l,c,a]of i.glows)t.push(o,l,c),n.push(a);if(!n.length)return;let r=new je;r.setAttribute("position",new Se(t,3)),r.setAttribute("scale",new Se(n,1));let s=new gt({transparent:!0,depthWrite:!1,blending:Vt,uniforms:{power:{value:e?.6:.37},screenH:{value:600}},vertexShader:"attribute float scale;uniform float screenH;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.z+=min(scale*.21,-p.z*.23);gl_Position=projectionMatrix*p;gl_PointSize=clamp(scale*screenH/max(.01,-p.z),2.,480.);}",fragmentShader:"uniform float power;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.64,.19,power*pow(max(0.,1.-r),3.));}"});i.scene.add(new fn(r,s)),i.glow=s}var no=class{constructor(e,{index:t=0,night:n=!1,soft:r=!1,eco:s=!1,trees:o=[]}={}){this.renderer=e,this.index=id(t),this.trees=nd(o),this.eco=!!s,this.night=!!n,this.soft=!!r,this.camera=new Tt(46,1,.035,240),this.width=0,this.height=0,this.right=0,this.bottom=0,this.clock=0,this.last=0,this.yaw=0,this.pitch=0,this.distance=1,this.mode="path",this.action="",this.elapsed=0,this.verse=-1,this.conceal=!1,this.passage=-1,this.page=0,this.rebuild()}rebuild(){if(!this.renderer)return;mc(this.space),this.space=null;let e={scene:new Lr,trail:[],glows:[],anchors:{},soft:this.soft};try{dr.has(this.mode)?td(e,this.index,this.night,this.eco):(Ku(e,this.index,this.trees,this.night,this.eco),e.anchors.door=[0,2.35,-6,2.45]),jf(e,this.night)}catch(t){throw mc(e),t}this.space=e,this.tween=null,this.shadow=!0,this.dirty=!0,this.action="",this.mode==="wall"&&(dc(e,!0),Ja(e,this.verse,this.conceal)),this.mode==="stele"&&Qa(e,this.passage,this.conceal),this.mode==="letter"&&eo(e,this.passage,this.conceal),e.paper&&pc(e,this.page),this.updateCamera()}setSite(e,t=this.trees){let n=id(e),r=nd(t);n===this.index&&String(r)===String(this.trees)&&r.length===this.trees.length||(this.index=n,this.trees=r,this.mode="path",this.page=0,this.passage=-1,this.verse=-1,this.conceal=!1,this.yaw=this.pitch=0,this.distance=1,this.rebuild())}setNight(e){!!e!==this.night&&(this.night=!!e,this.rebuild())}view(e){if(!this.space||!Wf.has(e)||["wall","court"].includes(e)&&this.index!==0||(e==="stele"||e==="letter")&&this.index!==1||e==="paper"&&this.index<2)return;let t=dr.has(e)!==dr.has(this.mode),n=this.current;this.mode=e,this.tween=null,this.yaw=this.pitch=0,this.distance=1,t?this.rebuild():!this.soft&&n&&!["trees","wall","stele","paper","letter","court"].includes(e)&&this.last?(this.tween={at:this.clock,from:n},this.dirty=!0):(this.updateCamera(),this.dirty=!0),e==="wall"&&dc(this.space,!0),Ja(this.space,e==="wall"?this.verse:-1,this.conceal),Qa(this.space,e==="stele"?Math.max(0,this.passage):-1,this.conceal),e==="letter"&&eo(this.space,this.passage,this.conceal)}selectPassage(e,t=!1){this.passage=Number.isInteger(e)&&e>=0&&e<7?e:-1,this.conceal=!!t,this.mode==="stele"&&(Qa(this.space,this.passage,this.conceal),this.dirty=!0),this.mode==="letter"&&(eo(this.space,this.passage,this.conceal),this.dirty=!0)}showPage(e){!Number.isInteger(e)||e<0||e>2||(this.page=e,pc(this.space,e),this.dirty=!0)}selectVerse(e,t=!1){this.verse=Number.isInteger(e)&&e>=0&&e<30?e:-1,this.conceal=!!t,this.mode==="wall"&&(Ja(this.space,this.verse,this.conceal),this.dirty=!0)}inset(e=0,t=0){let n=Math.max(0,ur(e)),r=Math.max(0,ur(t));this.right===n&&this.bottom===r||(this.right=n,this.bottom=r,this.dirty=!0,this.updateCamera())}drag(e,t){if(!this.space)return;this.tween=null;let n=dr.has(this.mode),r=this.mode==="trees"?.27:["wall","stele","paper","letter"].includes(this.mode)?.215:n?.87:.69;this.yaw=Ht(this.yaw-.005*ur(e),-r,r);let s=this.mode==="wall"||this.mode==="stele"||this.mode==="paper"||this.mode==="letter";this.pitch=Ht(this.pitch+.004*ur(t),s?-.04:n?-.22:-.18,s?.2:n?.37:.41),this.dirty=!0,this.updateCamera()}zoom(e){let t=this.mode==="trees",n=this.mode==="wall"||this.mode==="stele";this.distance=Ht(this.distance*Math.exp(Ht(ur(e)*83e-5,-.26,.26)),t?.94:n?.45:.73,n?1.08:t?1.25:1.38),this.tween=null,this.dirty=!0,this.updateCamera()}updateCamera(){if(!this.space)return;let e=this.renderer.domElement,t=this.width=Math.max(1,e.clientWidth||e.width),n=this.height=Math.max(1,e.clientHeight||e.height),r=Math.max(t*.25,t-this.right),s=Math.max(n*.22,n-this.bottom),o=r/s,l=this.camera,c=dr.has(this.mode),a=this.mode==="trees",h=c?Ht(1.03/o,1,1.61):Ht(1.1/o,1,1.43),u={path:[0,2.95,-6.72,25.67*h,-.062,.018,46],door:[0,3,-6.5,10.2*h,0,-.046,46],air:this.index===0?[0,1.2,-4.21,34.8*h,.074,.74,46]:[0,0,-1.91,28*h,.298,.64,46],trees:[0,0,6.28,49*h,0,1.238,46],court:[-9.96,1.44,-4.65,6.25,1.101,.209,58],wall:[yn.x,yn.y,yn.z,5.08,yn.yaw,.02,2*Math.atan(Math.max(4.31,7.18/o)/9.7)*180/Math.PI],stele:[Mn.x,Mn.y,Mn.z,4.946,Mn.yaw,.026,2*Math.atan(Math.max(4.31,5.39/o)/9.52)*180/Math.PI],paper:[rs.x,rs.y,rs.z,.576,0,1.429,2*Math.atan(Math.max(.469,.545/o)/1.152)*180/Math.PI],letter:[ss.x-.034,ss.y,ss.z,.62,0,1.467,2*Math.atan(Math.max(.548,.697/o)/1.24)*180/Math.PI],room:[0,1.182,-.423,3.15,0,.068,40],tea:[.315,.693,.234,1.45,.37,.534,41],sage:[0,1.447,-.534,1.71,-.063,.074,42],object:[-.622,this.index===3?.815:.778,.034,1.23,-.387,.473,42]}[this.mode];if(u[3]*=this.distance,u[4]+=this.yaw,u[5]=Ht(u[5]+this.pitch,-.21,1.52),c&&this.mode!=="paper"&&this.mode!=="letter"&&(u[6]+=Math.min(17,(h-1)*27)),this.mode==="stele"&&this.passage>=0&&this.distance<.99){let R=(2.82-this.passage)*.478*(1-this.distance)*1.92;u[0]+=R*Math.cos(Mn.yaw),u[2]-=R*Math.sin(Mn.yaw)}if(this.mode==="wall"&&this.verse>=0&&this.distance<.99){let R=yn.w*(14.5-this.verse)/34*(1-this.distance)*1.04;u[0]+=R*Math.cos(yn.yaw),u[2]-=R*Math.sin(yn.yaw)}if(this.tween){let R=Ei(0,c?.91:1.48,this.clock-this.tween.at);u=u.map((M,I)=>pt(this.tween.from[I],M,R)),R>=1&&(this.tween=null)}this.current=u;let[p,m,v,f,g,x,y]=u,S=f*Math.cos(x);l.position.set(p+Math.sin(g)*S,Math.max(.72,m+f*Math.sin(x)),v+Math.cos(g)*S),c&&(l.position.x=Ht(l.position.x,-2.91,2.91)),l.lookAt(p,m,v),l.fov=y,l.setViewOffset(r,s,0,0,t,n),l.updateMatrixWorld(),c||(this.space.scene.fog.density=a?.01:this.night?.02:.0165),this.space.glow&&(this.space.glow.uniforms.screenH.value=e.height*s/n),this.space.wisp&&(this.space.wisp.material.uniforms.scale.value=e.height*s/n)}project(e,t,n){let r=new U(e,t,n).project(this.camera);return{x:r.x*.5+.5,y:.5-r.y*.5,visible:r.z>-1&&r.z<1&&Math.abs(r.x)<1&&Math.abs(r.y)<1}}treePins(){if(!this.space?.trail.length)return[];let e=this.space.trail.slice(0,this.trees.length).map(({x:t,y:n,z:r,index:s})=>({index:s,...this.project(t,n,r)}));if(this.mode==="trees"){let t=this.height-this.bottom,n=Math.min(66,t*.225),r=Math.min(34,(t-2*n)/5)/this.height,s=[1/0,1/0];for(let o of e){let l=n/this.height+(5-Math.floor(o.index/2))*r,c=Math.min((t-n)/this.height,s[o.index%2]-r);o.y=Ht(o.y,l,c),s[o.index%2]=o.y,o.visible=o.visible&&o.y>0}}return e}pick(e,t){if(!this.space||!Number.isFinite(e)||!Number.isFinite(t))return null;if(this.mode==="trees"){let o=this.treePins(),l=23,c=null;for(let a of o){let h=Math.hypot((a.x-e)*this.width,(a.y-t)*this.height);a.visible&&h<l&&(l=h,c=a.index)}return c}let n=new Yr;n.setFromCamera(new ue(2*e-1,1-2*t),this.camera);let r=Zu(this.space,n,this.mode);if(r)return r;let s=Ou(this.space,n,this.mode==="wall");if(s)return s;for(let o of["object","tea","sage","door","court"]){let l=this.space.anchors[o];if(!l)continue;let[c,a,h,d]=l;if(n.ray.intersectsSphere(new zt(new U(c,a,h),d)))return o}return null}touch(e){!this.space?.object||!["tea","object"].includes(e)||(this.space.object.position.copy(this.space.objectBase),this.space.object.rotation.set(0,0,0),this.shadow=!0,this.elapsed=0,this.action=e,this.dirty=!0)}ambient(e){let t=this.space,n=this.clock;if(this.soft){this.action="";return}if(t.water&&(t.water.material.uniforms.time.value=n,t.specks.position.set(.31*Math.sin(.38*n),.19*Math.cos(.67*n),0)),t.incense){t.wisp&&(t.wisp.material.uniforms.time.value=n);let r=t.incense.geometry.attributes.position,s=this.action==="tea"?Math.sin(Math.min(1,this.elapsed/3)*Math.PI):0;for(let o=0;o<r.count;o++){let l=(n*.39+o/r.count)%1;r.setXYZ(o,.275+.042*Math.sin(l*6+.42*n)+.017*Math.cos(o*2.21),.668+l*(.227+s*.163),.55+.024*Math.sin(l*4+o))}r.needsUpdate=!0,t.incense.material.opacity=.068+.13*s}if(this.action)if(this.elapsed+=e,this.action==="object"){let r=t.object,s=Math.min(1,this.elapsed/1.54),o=Math.sin(Math.PI*s);r.position.copy(t.objectBase),r.rotation.set(0,0,0),this.index===0&&(r.rotation.z=-.33*o*Math.sin(s*Math.PI*3)),this.index===1&&(r.position.x+=.054*o*Math.sin(s*Re),r.position.z+=.043*o*Math.cos(s*Re)),this.index===2&&(r.rotation.x=Re*s),this.index===3&&(r.rotation.y=o*.77),this.shadow=!this.eco,s>=1&&(r.position.copy(t.objectBase),r.rotation.set(0,0,0),this.action="")}else this.elapsed>=3&&(this.action="")}tick(e){if(!this.space)return;let t=this.renderer,n=t.domElement,r=ur(e);if((this.width!==(n.clientWidth||n.width)||this.height!==(n.clientHeight||n.height))&&(this.dirty=!0),!this.dirty&&!this.tween&&(this.soft||this.last&&r>=this.last&&r-this.last<1e3/(this.eco?21:32)-1))return;let s=this.last?Ht((r-this.last)/1e3,0,.075):0;this.last=r,this.clock+=s,(this.dirty||this.tween)&&this.updateCamera(),this.ambient(s);let o=t.shadowMap.needsUpdate;try{t.shadowMap.needsUpdate=this.shadow&&!this.eco,t.render(this.space.scene,this.camera),this.shadow=!1,this.dirty=!1}finally{t.shadowMap.needsUpdate=o}}dispose(){mc(this.space),this.space=null,this.tween=null,this.renderer=null,this.trees=[]}};var rd=Object.freeze(["When speech and mind are both clear, the sun shines in an open sky.","I teach seeing one\u2019s own nature, to dispel mistaken teachings.","The Dharma itself is neither sudden nor gradual. Awakening can be swift or slow.","The way of seeing one\u2019s nature is hard to grasp while confused.","Explanations take many forms. What accords with the truth comes back to one.","In the dark house of affliction, keep the sun of wisdom shining.","A mistaken view brings trouble. A clear view dispels it.","Release your hold on both right and wrong, and clarity remains.","Awakening belongs to our own nature. To grasp a thought is to go astray.","Even amid delusion the mind can be clear. Right seeing frees it of the three obstacles.","Practising the Way in this world need not hinder anything you do.","Seeing your own mistakes again and again brings you into accord with the Way.","Each kind of being has its own path. They need not trouble one another.","Leave the Way to seek it elsewhere and a lifetime can pass without finding it.","A lifetime of restless striving ends in regret.","To see the true Way, act rightly. That very conduct is the Way.","Without the Way in your heart, you walk in darkness and do not see it.","One who truly practises does not dwell on the faults of the world.","In fixing on another\u2019s faults, you have already strayed.","Another\u2019s fault need not be mine. I have my own faults to see.","Let go of the impulse to condemn, and the knot of affliction loosens.","When neither hatred nor attachment troubles you, stretch out your legs and rest.","To help others change, find a way that meets their needs.","Help them put doubts to rest, and their own nature comes to light.","The Buddha\u2019s teaching lives in this world. Awakening takes place here.","Seeking awakening outside the world is like looking for horns on a rabbit.","Right seeing is called going beyond the world. Mistaken views bind us to it.","Let both views go, and the nature of awakening stands clear.","This verse teaches sudden awakening. It is also called the great vessel of the Dharma.","In confusion one may listen for aeons. Awakening takes only an instant."]);function Xf(i,{en:e,soft:t,trees:n,visited:r,tokens:s,choose:o,exit:l,toast:c,speak:a,stop:h}){let d=(oe,E)=>e?E:oe,u=d(["\u60E0\u80FD","\u738B\u9633\u660E","\u65AF\u5BBE\u8BFA\u838E","\u7F57\u7D20"],["Huineng","Wang","Spinoza","Russell"]),p=d(["\u677E\u6708\u7985\u9662","\u7AF9\u5F71\u4E66\u658B","\u78E8\u955C\u5C0F\u5C4B","\u6D77\u5D16\u4E66\u623F"],["Moonpine Temple","Bamboo Studio","Lens Workshop","Cliffside Study"]),m=d(["\u65E0\u76F8\u9882\u7985\u58C1","\u7AF9\u6797\u77F3\u523B","\u6848\u5934\u7A3F\u7EB8","\u6848\u5934\u7A3F\u7EB8"],["Verse wall","Inscription","Manuscript","Manuscript"]),v=(oe,E,C="",V="")=>{let T=document.createElement(E);return T.className=C,T.textContent=V,oe.append(T),T},f=(oe,E,C,V="")=>{let T=v(oe,"button",V,E);return T.onclick=C,T},g=v(i,"div","glass bar");f(g,d("\u2039 \u8FD4\u56DE","\u2039 Back"),l);let x=v(g,"span");x.hidden=!0;let y=v(i,"canvas"),S=v(i,"div","scroll"),R=new Ya({canvas:y,antialias:!1,powerPreference:"low-power",alpha:!1});R.setPixelRatio(Math.min(1.35,devicePixelRatio||1)),R.setSize(y.clientWidth||380,y.clientHeight||370,!1);let M=0,I="path",L=!1,P=0,X=0,J=!1,G=0,te=null,O=null,N=!1,B=d("\u6848\u5934\u4E66\u4FE1","Letter"),q=()=>n.slice(-12),Z=new no(R,{index:0,night:L,soft:t,eco:!0,trees:q()}),re=f(g,d("\u6708\u8272","Night"),()=>{L=!L,Z.setNight(L),re.textContent=L?d("\u6668\u5149","Day"):d("\u6708\u8272","Night")});function ae(oe){h(),I=oe,Z.view(I),["paper","wall","stele","letter"].includes(I)&&(P=M===1?X:0,J=!1),H()}let de=()=>r.includes(M);function Y(){!de()&&!o(M)||ae("room")}function H(){if(S.replaceChildren(),["wall","paper","stele","letter"].includes(I)){let E=I==="paper"||I==="letter"?"room":"path";M===1&&(X=P);let C=v(S,"div","bar");f(C,d("\u2039 \u56DE\u5230\u5C45\u6240","\u2039 Return"),()=>ae(E),"plain");let V=M===0?hc:M===1?Qn:hr[M].map(A=>e?A.en:A.zh),T=M===0?e?"Platform Sutra \xB7 Praj\xF1\u0101":Uu:M===1?e?"Reply to Lu Yuanjing":zu:hr[M][P][e?"sourceEn":"source"];v(C,"small","",(I==="letter"?B:m[M])+"  "+(P+1)+" / "+V.length),M===0?Z.selectVerse(P,J):M===1?Z.selectPassage(P,J):Z.showPage(P),v(S,"div","reading",J?"\u2022\u2022\u2022\u2022\u2022\u3000\u2022\u2022\u2022\u2022\u2022":M===0?V[P].replace("\uFF0C",`\uFF0C
`):V[P]),!J&&e&&M<2&&v(S,"p","dim",M===0?rd[P]:ku[P]),v(S,"small","",T);let _=A=>{P=(P+A+V.length)%V.length,h(),H()},b=v(S,"div","row gap");f(b,"\u2039",()=>_(-1)),M<2&&f(b,J?d("\u63ED\u6653","Reveal"):d("\u80CC\u8BF5","Hide"),()=>{J=!J,H()}),f(b,d("\u6717\u8BFB","Listen"),()=>{let A=M>1&&e;if(a(V[P],A))return;let w=window.speechSynthesis?.getVoices().find(F=>F.localService&&F.lang.toLowerCase().startsWith(A?"en":"zh"));if(!w){c(d("\u672A\u627E\u5230\u53EF\u7528\u7684\u672C\u673A\u8BED\u97F3\u3002","An offline voice is unavailable."));return}let k=new SpeechSynthesisUtterance(V[P]);k.lang=w.lang,k.voice=w,speechSynthesis.cancel(),speechSynthesis.speak(k)}),f(b,"\u203A",()=>_(1))}else{let E=v(S,"div","pills tight");u.forEach((_,b)=>f(E,_,()=>{b!==M&&(M=b,Z.setSite(b,q()),ae("path"))}).setAttribute("aria-pressed",String(b===M)));let C=v(S,"div","bar");v(C,"h2","",p[M]),v(C,"small","",s()+d(" \u679A\u6728\u7B7E"," tokens"));let V=v(S,"div","row gap");if(["room","tea","sage","object"].includes(I)){for(let[_,b]of[["path",d("\u6797\u5F84","Trail")],["sage",d("\u8FD1\u770B","Portrait")],["tea",d("\u8336\u5E2D","Tea")],["object",d("\u5668\u7269","Object")]])f(V,b,()=>{ae(_),(_==="tea"||_==="object")&&Z.touch(_)});f(S,M===1?B:m[M],()=>ae(["wall","letter","paper","paper"][M]),"primary wide gap")}else{M===0&&f(V,d("\u5165\u897F\u9662","Court"),()=>ae("court")),M<2&&f(V,m[M],()=>ae(M===0?"wall":"stele")),f(V,d("\u4FEF\u77B0","Above"),()=>ae("air")),I!=="path"&&f(V,d("\u6797\u5F84","Trail"),()=>ae("path"));let _=f(S,de()?d("\u8FDB\u5C4B\u62DC\u8BBF","Visit"):s()?d("\u7528\u4E00\u679A\u6728\u7B7E\u5F00\u8DEF","Use one token"):d("\u7D2F\u8BA1 12\u300136\u300172\u3001120 \u68F5\u5404\u5F97\u4E00\u7B7E","Tokens at 12, 36, 72 and 120 trees"),Y,"primary wide gap");_.disabled=!de()&&s()<=0}}S.scrollTop=0}y.onpointerdown=oe=>{y.setPointerCapture(oe.pointerId),O=[oe.clientX,oe.clientY,0]},y.onpointermove=oe=>{if(!O)return;let E=oe.clientX-O[0],C=oe.clientY-O[1];O=[oe.clientX,oe.clientY,O[2]+Math.abs(E)+Math.abs(C)],O[2]>5&&Z.drag(E,C)},y.onpointercancel=()=>O=null,y.onpointerup=oe=>{if(O&&O[2]<6){let E=y.getBoundingClientRect(),C=Z.pick((oe.clientX-E.left)/E.width,(oe.clientY-E.top)/E.height);C==="letter"&&de()?I==="letter"?(h(),P=(P+1)%Qn.length,H()):ae("letter"):["wall","stele","court"].includes(C)||C==="paper"&&de()?ae(C):C==="door"?de()?Y():c(d("\u8BF7\u5148\u7528\u6728\u7B7E\u5F00\u8DEF","Unlock with a token first")):C==="object"||C==="tea"?Z.touch(C):typeof C=="string"&&/^(joy|verse):\d+$/.test(C)&&(P=Number(C.split(":")[1]),H())}O=null},y.onwheel=oe=>Z.zoom(oe.deltaY);function K(){!N&&y.clientWidth&&y.clientHeight&&(R.setSize(y.clientWidth,y.clientHeight,!1),Z.dirty=!0)}let $=new ResizeObserver(K);$.observe(y);function le(oe){if(!N)try{!document.hidden&&oe-G>=42&&(Z.tick(oe),G=oe),te=requestAnimationFrame(le)}catch{l(),c(d("\u7ED8\u5236\u5DF2\u4E2D\u6B62\uFF0C\u53EF\u7EE7\u7EED\u4E8C\u7EF4\u8BA1\u65F6\u3002","The forest view closed. Your timer is still running."))}}return H(),te=requestAnimationFrame(le),{time(oe){x.hidden=!oe,x.textContent=oe},dispose(){N=!0,cancelAnimationFrame(te),$.disconnect(),"speechSynthesis"in window&&speechSynthesis.cancel(),Z.dispose(),R.dispose(),R.forceContextLoss()}}}return gd(qf);})();
