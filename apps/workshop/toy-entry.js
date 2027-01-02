// All previously saved experiments retain their own entry and local key.
const params=new URLSearchParams(location.search);
if(params.has('test')||params.has('legacy')||params.has('growth-test')||['free','story'].includes(params.get('layout'))||(params.has('example')&&!['little-town','garden-walk','village-fair'].includes(params.get('example'))))import('./growth.js?v=0.17.34');
else import('./direct.js?v=0.17.34');
