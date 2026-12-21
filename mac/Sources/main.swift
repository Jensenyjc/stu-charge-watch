import Cocoa
import SwiftUI
import WebKit

enum FavoritePointer {
 static let cursor:NSCursor = {
 let image=NSImage(size:NSSize(width:24,height:30),flipped:true){_ in
 let path=NSBezierPath();path.move(to:NSPoint(x:3,y:2));path.line(to:NSPoint(x:3,y:24));path.line(to:NSPoint(x:9,y:19));path.line(to:NSPoint(x:13,y:28));path.line(to:NSPoint(x:18,y:26));path.line(to:NSPoint(x:14,y:17));path.line(to:NSPoint(x:22,y:17));path.close();NSColor.black.setFill();path.fill();return true
 };return NSCursor(image:image,hotSpot:NSPoint(x:3,y:2))
 }()
}
struct WindowGlass:NSViewRepresentable {
 func makeNSView(context:Context)->NSVisualEffectView{let view=NSVisualEffectView();view.material = .underWindowBackground;view.blendingMode = .behindWindow;view.state = .active;return view}
 func updateNSView(_ view:NSVisualEffectView,context:Context){}
}
struct ClearGlass:View {
 var body:some View {
 RoundedRectangle(cornerRadius:20,style:.continuous).fill(.ultraThinMaterial)
 .overlay(RoundedRectangle(cornerRadius:20,style:.continuous).fill(Color.white.opacity(0.08)))
 .overlay(RoundedRectangle(cornerRadius:20,style:.continuous).strokeBorder(LinearGradient(colors:[.white.opacity(0.75),.white.opacity(0.12),.white.opacity(0.4)],startPoint:.topLeading,endPoint:.bottomTrailing),lineWidth:0.7))
 .allowsHitTesting(false)
 }
}
func editorialFont(_ size:CGFloat)->Font {
 let descriptor=NSFontDescriptor(name:"Times New Roman",size:size).addingAttributes([.cascadeList:[NSFontDescriptor(name:"Songti SC",size:size)]])
 return Font(NSFont(descriptor:descriptor,size:size) ?? NSFont(name:"Songti SC",size:size)!)
}
struct Place: Identifiable {let id:String;let name:String;let count:Int}
let catalog = (try? JSONSerialization.jsonObject(with:Data(contentsOf:Bundle.main.url(forResource:"catalog",withExtension:"json")!))) as? [String:Any] ?? [:]
let places:[Place] = (catalog["locations"] as? [[String:Any]] ?? []).map{Place(id:$0["id"] as? String ?? "",name:$0["name"] as? String ?? "",count:($0["device_ids"] as? [String] ?? []).count)}

struct Record:Decodable,Identifiable {
 struct Port:Decodable {let num:Int;let state:Int;let label:String}
 let id:String;let ports:[Port];let last_success:String?;let error:String?
 var fresh:Bool{guard error==nil,let raw=last_success else{return false};let f=ISO8601DateFormatter();f.formatOptions=[.withInternetDateTime,.withFractionalSeconds];guard let date=f.date(from:raw) else{return false};return (0...120).contains(Date().timeIntervalSince(date))}
 var free:Int{ports.filter{$0.state==1}.count}
}
final class Live:ObservableObject {
 @Published var records:[Record]=[]
 @Published var loading=false
 @Published var error:String?
 func refresh(){guard !loading else{return};loading=true
 DispatchQueue.global(qos:.utility).async{
 let task=Process(),output=Pipe(),errors=Pipe();task.executableURL=URL(fileURLWithPath:"/usr/bin/python3");task.arguments=[Bundle.main.url(forResource:"query",withExtension:"py")!.path];task.standardOutput=output;task.standardError=errors
 do{try task.run();let data=output.fileHandleForReading.readDataToEndOfFile();task.waitUntilExit();struct Reply:Decodable{let stations:[Record]};let reply=try JSONDecoder().decode(Reply.self,from:data);DispatchQueue.main.async{self.records=reply.stations;self.loading=false;self.error=reply.stations.first(where:{$0.error != nil})?.error}}
 catch{DispatchQueue.main.async{self.loading=false;self.error="查询服务不可用，请重试"}}
 }
 }
 func rows(_ p:Place)->[Record]{let ids=Set((catalog["devices"] as? [[String:Any]] ?? []).filter{$0["location_id"] as? String==p.id}.compactMap{$0["id"] as? String});return records.filter{ids.contains($0.id)}}
 func summary(_ p:Place)->String{let valid=rows(p).filter{$0.fresh};guard !valid.isEmpty else{return loading ? "正在更新":"状态暂不可用"};return "空闲 \(valid.reduce(0){$0+$1.free}) / \(valid.reduce(0){$0+$1.ports.count})" + (valid.count<p.count ? " · 部分更新":"")}
 var pinData:[String:String]{Dictionary(uniqueKeysWithValues:places.map{($0.id,summary($0))})}
}
struct MapView:NSViewRepresentable {
 var selected:String?
 var focusRequest:Int
 var summaries:[String:String]
 var onSelect:(String)->Void
 var onArrive:(String)->Void
 final class Coordinator:NSObject,WKScriptMessageHandler,WKNavigationDelegate {
 var parent:MapView
 var lastPayload=""
 init(_ parent:MapView){self.parent=parent}
 func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){lastPayload="";parent.updateNSView(webView,contextValue:self)}
 func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){if let data=message.body as? [String:String],let id=data["arrived"]{parent.onArrive(id)}else if let id=message.body as? String{parent.onSelect(id)}}
 }
 func makeCoordinator()->Coordinator{Coordinator(self)}
 func makeNSView(context:Context)->WKWebView {
 let config=WKWebViewConfiguration();config.userContentController.add(context.coordinator,name:"station");let web=WKWebView(frame:.zero,configuration:config);web.navigationDelegate=context.coordinator;web.setValue(false,forKey:"drawsBackground")
 let url=Bundle.main.url(forResource:"campus-map",withExtension:"svg")!
 var svg=(try? String(contentsOf:url,encoding:.utf8)) ?? ""
 svg=svg.replacingOccurrences(of:"<rect width=\"100%\" height=\"100%\" fill=\"#e0edcf\"/>",with:"")
 let locations=catalog["locations"] as? [[String:Any]] ?? []
 var pins="<g id='charging-pins'>"
 for location in locations {
 guard let id=location["id"] as? String,let name=location["name"] as? String,let x=location["map_x"] as? Int,let y=location["map_y"] as? Int else{continue}
 pins += "<g class='pin' data-id='\(id)' tabindex='0' role='button' aria-label='\(name)充电点' transform='translate(\(x),\(y))'><circle class='halo' r='24' fill='#fff' opacity='.85'/><circle class='dot' r='17' fill='#7372bd' stroke='white' stroke-width='3'/><path d='M 2 -10 L -6 1 L 0 1 L -2 10 L 7 -2 L 1 -2 Z' fill='white'/><rect x='-55' y='27' width='110' height='28' rx='9' fill='white' stroke='#d9e3dc'/><text x='0' y='46' text-anchor='middle' font-family='Times New Roman,Songti SC,serif' font-size='15' fill='#454d52'>\(name)</text></g>"
 }
 pins += "</g>";svg=svg.replacingOccurrences(of:"</svg>",with:pins+"</svg>")
 let html="""
 <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
 #hover{position:fixed;display:none;pointer-events:none;background:rgba(255,255,255,.65);backdrop-filter:blur(22px);padding:12px 16px;border:1px solid #dde4df;border-radius:12px;box-shadow:0 6px 24px #0002;font:13px "Times New Roman","Songti SC",serif;color:#353a3d;z-index:20;white-space:pre-line;line-height:1.7}.pin,.pin *{cursor:pointer!important;outline:none}.pin .dot{transform-box:fill-box;transform-origin:center}.pin:hover .dot{transform:scale(1.12)}.pin .halo,.pin .dot{transition:all .22s}.pin:hover .halo,.pin:focus .halo{r:29;fill:#e2ddfa}.pin.active .dot{fill:#5754a4}.pin.active .halo{r:29;fill:#d0c8f4}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#stage{position:absolute;inset:24px;display:flex;align-items:center;justify-content:center}svg{width:100%;height:100%;object-fit:contain;transform-origin:center;will-change:transform;touch-action:none}nav{position:absolute;right:20px;bottom:20px;display:flex;gap:1px;background:rgba(255,255,255,.45);backdrop-filter:blur(24px);border:1px solid #ffffffaa;border-radius:9px;overflow:hidden;box-shadow:0 2px 10px #0001}button{border:0;background:transparent;padding:10px 14px;font-size:16px;color:#333;cursor:pointer}
 </style></head><body><div id="hover"></div><div id="stage">\(svg)</div><nav><button onclick="zoom(-.25)">−</button><button onclick="reset()" title="适合窗口" aria-label="适合窗口">⊡</button><button onclick="zoom(.25)">＋</button></nav><script>document.querySelectorAll('.pin').forEach(p=>{function choose(){window.webkit.messageHandlers.station.postMessage(p.dataset.id)}p.addEventListener('click',choose);p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}})});function selectPin(id){document.querySelectorAll('.pin').forEach(p=>p.classList.toggle('active',p.dataset.id===id))}let summaries={};const tip=document.getElementById('hover');let hovered=null;function showTip(p){hovered=p;const title=p.querySelector('text').textContent;tip.textContent=title+'\\n'+(summaries[p.dataset.id]||'正在更新');tip.style.display='block'}function updateSummaries(data){summaries=data;if(hovered)showTip(hovered);document.querySelectorAll('.pin').forEach(p=>{const text=data[p.dataset.id]||'';p.querySelector('.dot').style.fill=text.startsWith('空闲') ? (text.startsWith('空闲 0 /')?'#cf5656':'#299b68'):'#a5adbb'})}document.querySelectorAll('.pin').forEach(p=>{p.addEventListener('mouseenter',()=>showTip(p));p.addEventListener('mousemove',e=>{tip.style.left=Math.min(innerWidth-tip.offsetWidth-12,e.clientX+16)+'px';tip.style.top=Math.max(12,Math.min(innerHeight-tip.offsetHeight-12,e.clientY-60))+'px'});p.addEventListener('mouseleave',()=>{hovered=null;tip.style.display='none'})});const svg=document.querySelector('svg'),stage=document.getElementById('stage');
 let lastFocus=-1,focusTimer=0;function requestFocus(id,token){if(token===lastFocus)return;lastFocus=token;if(!id)return;clearTimeout(focusTimer);focusTimer=setTimeout(()=>focusPin(id),100)}function focusPin(id){const pin=[...document.querySelectorAll('.pin')].find(p=>p.dataset.id===id);if(!pin)return;const pt=pin.transform.baseVal.getItem(0).matrix,r=stage.getBoundingClientRect(),vb=svg.viewBox.baseVal,factor=Math.min(r.width/vb.width,r.height/vb.height);target.s=2.8;target.x=-(pt.e-vb.width/2)*factor*target.s;target.y=-(pt.f-vb.height/2)*factor*target.s;flight={start:performance.now(),from:{...current},to:{...target},duration:1600,id:id};schedule()}let target={s:1,x:0,y:0},current={s:1,x:0,y:0},frame=0,flight=null,lastTime=0;
 function render(now){frame=0;let moving=false;if(flight){const t=Math.min(1,(now-flight.start)/flight.duration),ease=t*t*t*(t*(t*6-15)+10);for(const k of ['s','x','y'])current[k]=flight.from[k]+(flight.to[k]-flight.from[k])*ease;moving=t<1;if(t>=.90&&!flight.notified){flight.notified=true;window.webkit.messageHandlers.station.postMessage({arrived:flight.id})}if(!moving)flight=null}else{const dt=lastTime ? Math.min(50,now-lastTime):16.67,alpha=1-Math.exp(-dt/65);for(const k of ['s','x','y']){current[k]+=(target[k]-current[k])*alpha;if(Math.abs(target[k]-current[k])>.0001)moving=true;else current[k]=target[k]}}lastTime=now;svg.style.transform=`translate(${current.x}px,${current.y}px) scale(${current.s})`;if(moving)frame=requestAnimationFrame(render)}
 function interruptFlight(){if(flight){flight=null;target={...current}}}
 stage.addEventListener('wheel',interruptFlight,{capture:true,passive:true});stage.addEventListener('gesturestart',interruptFlight,{capture:true,passive:true});stage.addEventListener('pointerdown',interruptFlight,{capture:true,passive:true});

 function schedule(){if(!frame)frame=requestAnimationFrame(render)}
 function scaleAt(value,cx,cy){const r=stage.getBoundingClientRect(),x=(cx??r.left+r.width/2)-(r.left+r.width/2),y=(cy??r.top+r.height/2)-(r.top+r.height/2),next=Math.max(.5,Math.min(5,value)),ratio=next/target.s;target.x=x-(x-target.x)*ratio;target.y=y-(y-target.y)*ratio;target.s=next;schedule()}
 function zoom(n){interruptFlight();scaleAt(target.s*Math.exp(n))}
 function reset(){interruptFlight();target={s:1,x:0,y:0};schedule()}
 stage.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey){scaleAt(target.s*Math.exp(-e.deltaY*.012),e.clientX,e.clientY)}else{target.x-=e.deltaX;target.y-=e.deltaY;schedule()}},{passive:false});
 let gestureScale=1;stage.addEventListener('gesturestart',e=>{e.preventDefault();gestureScale=target.s},{passive:false});stage.addEventListener('gesturechange',e=>{e.preventDefault();scaleAt(gestureScale*e.scale,e.clientX,e.clientY)},{passive:false});stage.addEventListener('gestureend',e=>e.preventDefault(),{passive:false});
 let drag=null;stage.addEventListener('pointerdown',e=>{if(e.target.closest('.pin'))return;drag={x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);stage.style.cursor='grabbing'});stage.addEventListener('pointermove',e=>{if(!drag)return;target.x+=e.clientX-drag.x;target.y+=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};schedule()});function stop(){drag=null;stage.style.cursor='grab'}stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);stage.style.cursor='grab';stage.addEventListener('dblclick',e=>{if(!e.target.closest('.pin'))scaleAt(target.s*1.4,e.clientX,e.clientY)});
 </script></body></html>
 """
 web.loadHTMLString(html,baseURL:nil);return web
 }
 func updateNSView(_ view:WKWebView,context:Context){context.coordinator.parent=self;updateNSView(view,contextValue:context.coordinator)}
 func updateNSView(_ view:WKWebView,contextValue:Coordinator){let payload:[String:Any]=["id":selected ?? "","summaries":summaries,"focus":focusRequest];guard let data=try? JSONSerialization.data(withJSONObject:payload),let json=String(data:data,encoding:.utf8) else{return};guard contextValue.lastPayload != json else{return};contextValue.lastPayload=json;view.evaluateJavaScript("(()=>{const p="+json+";selectPin(p.id);requestFocus(p.id,p.focus);updateSummaries(p.summaries)})()",completionHandler:nil)}

}
struct Content:View {
 @StateObject private var live=Live()
 @State private var showFavorites=false
 @State private var showSearch=false
 @FocusState private var searchFocused:Bool
 @State private var focusRequest=0
 @State private var destination:Place?
 @State private var detailVisible=false
 @State private var navigationToken=0
 @State private var page="map"
 @State private var mapSelection:Place?
 @State private var query=""
 @State private var detail:Place?
 @State private var favorites=Set(UserDefaults.standard.stringArray(forKey:"favorites") ?? [])
 private var filtered:[Place]{places.filter{(page != "favorites" || favorites.contains($0.id)) && (query.isEmpty || $0.name.contains(query))}}
 var body:some View {
 mapPage.frame(maxWidth:.infinity,maxHeight:.infinity).background(Color(nsColor:.textBackgroundColor))
 .onAppear{live.refresh()}.onReceive(Timer.publish(every:30,on:.main,in:.common).autoconnect()){_ in live.refresh()}.frame(minWidth:900,minHeight:620).sheet(item:$detail){p in detailView(p)}
 }
 private var mapPage:some View {
 ZStack(alignment:.trailing){VStack(alignment:.leading,spacing:12){MapView(selected:destination?.id ?? mapSelection?.id,focusRequest:focusRequest,summaries:live.pinData,onSelect:{id in if let place=places.first(where:{$0.id==id}){openMapPlace(place)}},onArrive:{id in guard destination?.id==id else{return};withAnimation(.timingCurve(0.20,0.72,0.20,1,duration:0.48)){detailVisible=true};destination=nil}).clipShape(RoundedRectangle(cornerRadius:12)).overlay(RoundedRectangle(cornerRadius:12).stroke(Color.primary.opacity(0.06)).allowsHitTesting(false))}.padding(12).frame(maxWidth:.infinity,maxHeight:.infinity)
 if let p=mapSelection {mapDetail(p).frame(width:320).shadow(color:.black.opacity(0.06),radius:18,x:-6).padding(.vertical,12).padding(.trailing,12).offset(x:detailVisible ? 0:350).opacity(detailVisible ? 1:0).allowsHitTesting(detailVisible).accessibilityHidden(!detailVisible)}
 }.overlay(alignment:.topLeading){HStack(spacing:0){Button{toggleSearch()}label:{Image(systemName:"magnifyingglass").frame(width:36,height:36)}.buttonStyle(.plain).help("搜索地点 (⌘F)").keyboardShortcut("f",modifiers:.command);Button{withAnimation(.timingCurve(0.2,0.75,0.2,1,duration:0.32)){showFavorites.toggle();showSearch=false}}label:{Image(systemName:showFavorites ? "star.fill":"star").frame(width:36,height:36)}.buttonStyle(.plain).help("收藏");Button{live.refresh()}label:{Image(systemName:live.loading ? "hourglass":"arrow.clockwise").frame(width:36,height:36)}.buttonStyle(.plain).disabled(live.loading).keyboardShortcut("r",modifiers:.command).help(live.error ?? "刷新状态 (⌘R)")}.font(editorialFont(15)).foregroundStyle(Color.primary.opacity(0.7)).background(.ultraThinMaterial,in:RoundedRectangle(cornerRadius:10)).overlay(RoundedRectangle(cornerRadius:10).stroke(Color.primary.opacity(0.07)).allowsHitTesting(false)).shadow(color:.black.opacity(0.04),radius:8,y:2).padding(24)} .overlay(alignment:.topLeading){
 VStack(alignment:.leading,spacing:0){
 if showSearch {
 searchPanel.fixedSize(horizontal:false,vertical:true)
 .transition(.asymmetric(insertion:.opacity.combined(with:.offset(y:-6)),removal:.opacity))
 }
 if showFavorites {
 favoritesPanel.fixedSize(horizontal:false,vertical:true)
 .transition(.asymmetric(insertion:.opacity.combined(with:.offset(y:-6)),removal:.opacity))
 }
 }.frame(width:320,alignment:.topLeading).padding(.leading,24).padding(.top,72)
 }.clipped()
 }
 private var favoritesPanel:some View {
 VStack(alignment:.leading,spacing:14){Text("我的收藏").font(editorialFont(15));if favorites.isEmpty{Text("暂无收藏").foregroundStyle(.secondary)};ForEach(places.filter{favorites.contains($0.id)}){p in HStack(spacing:10){Button{openFavorite(p)}label:{HStack{Text(p.name);Spacer();Text(live.summary(p)).foregroundStyle(.secondary)}.padding(.vertical,8).contentShape(Rectangle())}.buttonStyle(.plain).onHover{inside in (inside ? NSCursor.pointingHand:NSCursor.arrow).set()};Button{toggle(p)}label:{Image(systemName:"trash").frame(width:28,height:28).contentShape(Rectangle())}.buttonStyle(.plain).help("取消收藏").onHover{inside in (inside ? NSCursor.pointingHand:NSCursor.arrow).set()}}}
}.padding(20).frame(width:280,alignment:.leading).fixedSize(horizontal:false,vertical:true).onHover{_ in NSCursor.arrow.set()}.background(.regularMaterial,in:RoundedRectangle(cornerRadius:18)).overlay(RoundedRectangle(cornerRadius:18).strokeBorder(.white.opacity(0.5),lineWidth:0.5).allowsHitTesting(false)).shadow(color:.black.opacity(0.12),radius:16,y:6)
 }
 private func toggleSearch(){
 withAnimation(.timingCurve(0.2,0.75,0.2,1,duration:0.32)){showSearch.toggle();showFavorites=false}
 if showSearch{searchFocused=true}else{query=""}
 }
 private var searchPanel:some View {
 VStack(alignment:.leading,spacing:12){
 HStack(spacing:8){
 Image(systemName:"magnifyingglass").foregroundStyle(.secondary)
 TextField("搜索充电地点",text:$query)
 .textFieldStyle(.plain)
 .focused($searchFocused)
 .onSubmit{if let first=filtered.first{openFavorite(first)}}
 .onKeyPress(.escape){toggleSearch();return .handled}
 }
 .font(editorialFont(14))
 Rectangle().fill(Color.primary.opacity(0.08)).frame(height:1)
 if filtered.isEmpty{
 Text("没有找到匹配的地点").font(editorialFont(13)).foregroundStyle(.secondary)
 }else{
 ScrollView{
 VStack(alignment:.leading,spacing:2){
 ForEach(filtered){p in
 Button{openFavorite(p)}label:{HStack{Text(p.name);Spacer();Text(live.summary(p)).foregroundStyle(.secondary)}.padding(.vertical,8).contentShape(Rectangle())}
 .buttonStyle(.plain)
 .onHover{inside in (inside ? NSCursor.pointingHand:NSCursor.arrow).set()}
 }
 }
 }
 .frame(maxHeight:260)
 }
 }
 .padding(20).frame(width:280,alignment:.leading).fixedSize(horizontal:false,vertical:true).onHover{_ in NSCursor.arrow.set()}.background(.regularMaterial,in:RoundedRectangle(cornerRadius:18)).overlay(RoundedRectangle(cornerRadius:18).strokeBorder(.white.opacity(0.5),lineWidth:0.5).allowsHitTesting(false)).shadow(color:.black.opacity(0.12),radius:16,y:6)
 }
 private func openMapPlace(_ place:Place){
 navigationToken+=1
 destination=nil
 withAnimation(.easeOut(duration:0.18)){showFavorites=false;showSearch=false}
 withAnimation(.timingCurve(0.20,0.72,0.20,1,duration:0.48)){
 mapSelection=place
 detailVisible=true
 }
 }
 private func openFavorite(_ place:Place){
 withAnimation(.easeOut(duration:0.2)){showFavorites=false;showSearch=false}
 navigationToken+=1
 let token=navigationToken
 withAnimation(.easeOut(duration:0.18)){detailVisible=false}
 DispatchQueue.main.asyncAfter(deadline:.now()+0.19){
 guard navigationToken==token else{return}
 var transaction=Transaction();transaction.disablesAnimations=true
 withTransaction(transaction){mapSelection=place;destination=place}
 focusRequest+=1
 }
 }
 private let ink=Color(red:0.37,green:0.35,blue:0.64)
 private let mint=Color(red:0.20,green:0.55,blue:0.46)
 private func mapDetail(_ p:Place)->some View {
 VStack(spacing:0){
 HStack(alignment:.top){VStack(alignment:.leading,spacing:6){Text(p.name).font(.custom("Songti SC",size:28)).foregroundStyle(Color.black)};Spacer();Button{toggle(p)}label:{Image(systemName:favorites.contains(p.id) ? "star.fill":"star").frame(width:24,height:28)}.help(favorites.contains(p.id) ? "取消收藏":"收藏").onHover{inside in (inside ? NSCursor.pointingHand:NSCursor.arrow).set()};Button{navigationToken+=1;destination=nil;withAnimation(.easeOut(duration:0.3)){detailVisible=false}}label:{Image(systemName:"xmark").frame(width:24,height:28)}.help("关闭详情").onHover{inside in (inside ? NSCursor.pointingHand:NSCursor.arrow).set()}}.buttonStyle(.plain).foregroundStyle(Color.black).padding(24)

 HStack(alignment:.firstTextBaseline,spacing:8){let valid=live.rows(p).filter{$0.fresh};Text(valid.isEmpty ? "—":"\(valid.reduce(0){$0+$1.free})").font(.custom("TimesNewRomanPS-BoldMT",size:40));Text("可用插座").font(editorialFont(12)).foregroundStyle(.secondary);Spacer();if live.loading{ProgressView().controlSize(.small)}}.padding(.horizontal,24).padding(.vertical,22)
 HStack(spacing:14){Label("空闲",systemImage:"circle.fill").foregroundStyle(mint);Label("占用",systemImage:"circle").foregroundStyle(.secondary)}.font(editorialFont(10)).frame(maxWidth:.infinity,alignment:.leading).padding(.horizontal,24).padding(.bottom,18)

 ScrollView{VStack(spacing:12){ForEach(Array(deviceNames(p).enumerated()),id:\.element){index,name in deviceSection(name,index:index);}}}.frame(maxHeight:.infinity)
 }.background(Color(nsColor:.textBackgroundColor)).clipShape(RoundedRectangle(cornerRadius:20)).onHover{_ in NSCursor.arrow.set()}
 }
 private func deviceSection(_ name:String,index:Int)->some View {
 let id=String(name.suffix(11))
 let record=live.records.first{$0.id==id}
 return VStack(alignment:.leading,spacing:14){
 HStack{(Text("设备 ").font(.custom("Songti SC",size:17).weight(.bold))+Text(String(format:"%02d",index+1)).font(.custom("TimesNewRomanPS-BoldMT",size:17))).font(editorialFont(13));Spacer();Text(record?.fresh==true ? "\(record!.free) / \(record!.ports.count) 可用":"暂无状态").font(editorialFont(13)).foregroundStyle(.secondary)}
 Text(id).font(editorialFont(10)).foregroundStyle(.tertiary).textSelection(.enabled)
 if let record=record,record.fresh {
 LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:7),count:5),spacing:7){ForEach(record.ports,id:\.num){port in portCell(port)}}
 }else if let error=record?.error{Text(error).font(editorialFont(13)).foregroundStyle(.secondary)}
 }.padding(24)
 }
 private func portCell(_ port:Record.Port)->some View {
 let available=port.state==1
 let tint=available ? Color(red:0.27,green:0.63,blue:0.49):Color(red:0.67,green:0.72,blue:0.77)
 let shape=RoundedRectangle(cornerRadius:8,style:.continuous)
 return Text(String(format:"%02d",port.num))
 .font(.custom("TimesNewRomanPS-BoldMT",size:14))
 .foregroundStyle(available ? Color(red:0.12,green:0.37,blue:0.28):Color.primary.opacity(0.58))
 .frame(maxWidth:.infinity).frame(height:34)
 .background {
 shape.fill(Color(nsColor:.controlBackgroundColor).opacity(0.85))
 shape.fill(LinearGradient(colors:[tint.opacity(available ? 0.14:0.04),tint.opacity(available ? 0.26:0.09)],startPoint:.topLeading,endPoint:.bottomTrailing))
 shape.fill(LinearGradient(colors:[Color.white.opacity(0.55),Color.white.opacity(0.04)],startPoint:.top,endPoint:.center))
 }
 .overlay(shape.strokeBorder(LinearGradient(colors:[Color.white.opacity(0.9),tint.opacity(0.12)],startPoint:.topLeading,endPoint:.bottomTrailing),lineWidth:0.7).allowsHitTesting(false))
 .shadow(color:tint.opacity(available ? 0.14:0.07),radius:3,x:0,y:2)
 .help("\(port.num) 号 · \(port.label)")
 }
 private func deviceNames(_ p:Place)->[String]{(catalog["devices"] as? [[String:Any]] ?? []).filter{$0["location_id"] as? String == p.id}.map{($0["name"] as? String ?? "充电设备")+" · "+($0["id"] as? String ?? "")}}

 private func toggle(_ p:Place){if favorites.contains(p.id){favorites.remove(p.id)}else{favorites.insert(p.id)};UserDefaults.standard.set(Array(favorites),forKey:"favorites")}
 private func detailView(_ p:Place)->some View {
 VStack(alignment:.leading,spacing:22){HStack{Text(p.name).font(.title2.weight(.semibold));Spacer();Button("完成"){detail=nil}.keyboardShortcut(.defaultAction)};Text("\(p.count) 台设备 · \(p.count*20) 个插座").foregroundStyle(.secondary);Divider();Label("实时查询尚未接入",systemImage:"info.circle").foregroundStyle(.secondary);Button(favorites.contains(p.id) ? "取消收藏":"收藏地点"){toggle(p)}}.padding(28).frame(width:380)
 }
}
class Delegate:NSObject,NSApplicationDelegate {
 var window:NSWindow!
 func applicationDidFinishLaunching(_ notification:Notification){window=NSWindow(contentRect:NSRect(x:0,y:0,width:1040,height:780),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false);window.title="CGISTU";window.titlebarAppearsTransparent=true;window.isOpaque=true;window.backgroundColor = .windowBackgroundColor;window.contentView=NSHostingView(rootView:Content());window.center();window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)}
 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
}
let app=NSApplication.shared
let delegate=Delegate();app.delegate=delegate;app.setActivationPolicy(.regular);app.run()
