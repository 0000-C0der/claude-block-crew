/* A whole game as one script for the Command Bar in Roblox Studio: ground, parts, and a server script with the rules. */
import { clean, rows } from './kit.js';
import { LOOKS, special, spots } from './gamekit.js';
import { carParts, roadWalls } from './road.js';
const str = s => '"' + String(s ?? '').replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ').replace(/[\[\]]/g, '') + '"', f = x => String(+(+x).toFixed(3)), v3 = a => `Vector3.new(${a.map(f)})`;
const lua = o => o == null ? 'nil' : Array.isArray(o) ? `{${o.map(lua).join(',')}}` : typeof o === 'object' ? `{${Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => `${k}=${lua(v)}`).join(',')}}` : typeof o === 'string' ? str(o) : typeof o === 'number' ? f(o) : String(o);
const SERVER = `--[[ The rules of the game. Change the numbers in G and T as you like. ]]
local Players=game:GetService("Players")
local Run=game:GetService("RunService")
local root=script.Parent
local G=--G--
local T=--T--
local things=Instance.new("Folder") things.Name="Things" things.Parent=root
local S={} --[[ one table per player ]]
local parts,named={},{}
local function open(id)
	if not id or id=="" then return end
	for _,p in ipairs(named[id] or {}) do
		local on=p:GetAttribute("Off")
		p:SetAttribute("Off",not on)
		p.CanCollide=on and p:GetAttribute("Solid")~=false
		p.CanTouch=on
		p.Transparency=on and (p:GetAttribute("See") or 0) or 1
	end
end
local function make(size,at,color,mat,shape)
	local p=Instance.new("Part") p.Anchored=true p.CanCollide=false p.Size=size p.CFrame=CFrame.new(at) p.Color=Color3.fromHex(color) p.Material=mat or Enum.Material.Neon
	if shape then p.Shape=shape end
	p.Parent=things return p
end
local function label(p,text,up)
	local b=Instance.new("BillboardGui") b.Size=UDim2.fromOffset(220,50) b.StudsOffset=Vector3.new(0,up or 3,0) b.MaxDistance=60 b.Parent=p
	local t=Instance.new("TextLabel") t.Size=UDim2.fromScale(1,1) t.BackgroundTransparency=1 t.TextColor3=Color3.new(1,1,1) t.TextStrokeTransparency=.4 t.TextScaled=false t.TextSize=18 t.TextWrapped=true t.Font=Enum.Font.GothamBold t.Text=text t.Parent=b
	return t
end
local function who(hit)
	local c=hit and hit.Parent local d=c and c:GetAttribute("Driver") if d then local q=Players:GetPlayerByUserId(d) c=q and q.Character end local h=c and c:FindFirstChildOfClass("Humanoid") local p=c and Players:GetPlayerFromCharacter(c)
	if p and h and h.Health>0 and S[p] and not S[p].won then return p,h,S[p] end
end
local function say(p,text) local s=S[p] if s and s.msg then s.msg.Text=text local n=(s.n or 0)+1 s.n=n task.delay(3,function() if s.n==n and s.msg then s.msg.Text="" end end) end end
local function missing(s)
	local w=G.win
	if w.coins and s.coins<w.coins then return (w.coins-s.coins).." more coins" end
	if w.cash and s.cash<w.cash then return math.ceil(w.cash-s.cash).." more in the bank" end
	if w.defeat and s.beaten<w.defeat then return (w.defeat-s.beaten).." more enemies" end
	if w.laps and s.laps<w.laps then return (w.laps-s.laps).." more laps" end
	if w.drift and s.points<w.drift then return math.ceil(w.drift-s.points).." more drift points" end
	if w.seconds and os.clock()-s.start<w.seconds then return math.ceil(w.seconds-os.clock()+s.start).." more seconds" end
end
local function fresh(s) s.laps=0 s.points=0 s.chain=0 s.rest=0 s.next=1 s.round=false s.coins=0 s.cash=0 s.beaten=0 s.income=0 s.lives=G.lives s.start=os.clock() s.back=CFrame.new(G.start+Vector3.new(0,3.5,0))*CFrame.Angles(0,math.rad(G.face+180),0) s.won=false s.speed=1 s.jump=1 s.bought={} end
local function win(p) local s=S[p] if s.won then return end s.won=true say(p,"You made it in "..math.floor(os.clock()-s.start).." seconds!") task.delay(8,function() if S[p]==s then fresh(s) p:LoadCharacter() end end) end
local function legs(p) local s=S[p] local h=p.Character and p.Character:FindFirstChildOfClass("Humanoid") if s and h then h.UseJumpPower=false h.WalkSpeed=G.speed*s.speed*(s.fast or 1) h.JumpHeight=G.car and 0 or G.jump*s.jump*(s.high or 1) end if s and s.car then s.car:SetAttribute("Fast",s.speed*(s.fast or 1)) end end
local function hurt(p,h) local s=S[p] if s.safe and os.clock()<s.safe then return end if s.shield and os.clock()<s.shield then s.shield=nil s.safe=os.clock()+1.5 return end h.Health=0 end
--[[ the parts of the world ]]
for _,p in ipairs(root:GetDescendants()) do if p:IsA("BasePart") and p:GetAttribute("Special") then
	local id=p:GetAttribute("Id")
	if id then named[id]=named[id] or {} table.insert(named[id],p) end
	local m,sp=p:GetAttribute("Move"),p:GetAttribute("Spin")
	if m or sp or p:GetAttribute("Bob") then table.insert(parts,{p=p,cf=p.CFrame,home=p:GetAttribute("Home"),m=m,t=p:GetAttribute("Time") or 5,sp=sp,bob=p:GetAttribute("Bob")}) end
	if p:GetAttribute("Hurt") then p.Touched:Connect(function(x) local q,h=who(x) if q then hurt(q,h) end end) end
	local bounce=p:GetAttribute("Bounce")
	if bounce then p.Touched:Connect(function(x) local q=who(x) local r=q and q.Character:FindFirstChild("HumanoidRootPart") if r then local v=r.AssemblyLinearVelocity r.AssemblyLinearVelocity=Vector3.new(v.X,math.sqrt(2*workspace.Gravity*bounce),v.Z) end end) end
	if p:GetAttribute("Fall") then local busy=false p.Touched:Connect(function(x) if busy or not who(x) then return end busy=true task.wait(.55) local see=p.Transparency p.CanCollide=false p.Transparency=1 task.wait(3.5) p.CanCollide=true p.Transparency=see busy=false end) end
end end
--[[ coins, doors, people ]]
local foes={}
local function foe(t,temp)
	local p=make(Vector3.new(t.size,t.size,t.size),t.at+Vector3.new(0,t.size/2,0),t.color,Enum.Material.SmoothPlastic,Enum.PartType.Ball)
	local e={p=p,t=t,home=p.Position,pos=p.Position,temp=temp,ph=#foes*1.7} table.insert(foes,e) return e
end
for i,t in ipairs(T) do
	if t.t=="coin" then
		for _,at in ipairs(t.spots) do local p=make(Vector3.new(.3,1.6,1.6),at,"ffc93f",Enum.Material.Metal,Enum.PartType.Cylinder) local off=false
			p.Touched:Connect(function(x) local q,_,s=who(x) if off or not q then return end off=true p.Transparency=1 s.coins=s.coins+t.worth s.cash=s.cash+t.worth task.wait(15) off=false p.Transparency=0 end) end
	elseif t.t=="goal" then
		local p=make(Vector3.new(6,.4,6),t.at,"7dffc8") label(p,"Finish",5)
		p.Touched:Connect(function(x) local q,_,s=who(x) if not q then return end local m=missing(s) if m then say(q,"You still need "..m) else win(q) end end)
	elseif t.t=="checkpoint" then
		local p=make(Vector3.new(5,.3,5),t.at,"ff8a5c")
		p.Touched:Connect(function(x) local q,_,s=who(x) if q and s.cp~=i then s.cp=i s.back=CFrame.new(t.at+Vector3.new(0,3.5,0)) say(q,"Checkpoint") end end)
	elseif t.t=="key" or t.t=="button" then
		local p=make(t.t=="key" and Vector3.new(1,2,1) or Vector3.new(3,.5,3),t.at,t.t=="key" and "ffd35c" or "ff5f57") local used=false if t.text then label(p,t.text) end
		p.Touched:Connect(function(x) local q=who(x) if used or not q then return end used=true open(t.opens) if t.t=="key" then p:Destroy() end say(q,t.text~="" and t.text or "Something opened") end)
	elseif t.t=="shop" then
		local p=make(Vector3.new(5,.4,5),t.at,"ffd35c") label(p,(t.text~="" and t.text or "Buy")..": "..t.cost) local last=0
		p.Touched:Connect(function(x) local q,_,s=who(x) if not q or os.clock()-last<.5 or s.bought[i] then return end last=os.clock()
			if s.cash<t.cost then say(q,"That costs "..t.cost) return end
			s.cash=s.cash-t.cost s.bought[i]=true if not p:GetAttribute("Used") then p:SetAttribute("Used",true) open(t.opens) end
			if t.gives=="income" then s.income=s.income+t.amount elseif t.gives=="speed" then s.speed=s.speed*t.amount elseif t.gives=="jump" then s.jump=s.jump*t.amount end legs(q) say(q,"Yours!") end)
	elseif t.t=="power" then
		local p=make(Vector3.new(2,2,2),t.at,"7cc4ff",Enum.Material.Neon,Enum.PartType.Ball) label(p,t.kind) local off=false
		p.Touched:Connect(function(x) local q,_,s=who(x) if off or not q then return end off=true p.Transparency=1
			if t.kind=="speed" then s.fast=1.55 elseif t.kind=="jump" then s.high=1.8 elseif t.kind=="shield" then s.shield=os.clock()+t.seconds elseif t.kind=="magnet" then s.cash=s.cash+3 s.coins=s.coins+3 end legs(q)
			task.delay(t.seconds,function() s.fast=nil s.high=nil if S[q]==s then legs(q) end end) task.wait(15) off=false p.Transparency=0 end)
	elseif t.t=="npc" or t.t=="sign" then
		local p=make(t.t=="npc" and Vector3.new(2,5,2) or Vector3.new(4,3,.4),t.at+Vector3.new(0,t.t=="npc" and 2.5 or 1.5,0),t.color or "b98a5e",Enum.Material.SmoothPlastic) p.CanCollide=true
		local l=label(p,t.text or t.name,4) if t.says and #t.says>0 then task.spawn(function() local n=0 while p.Parent do n=n%#t.says+1 l.Text=t.name..": "..t.says[n] task.wait(5) end end) end
	elseif t.t=="enemy" then foe(t)
	elseif t.t=="spawner" then
		make(Vector3.new(4,.3,4),t.at,"c27bff") task.spawn(function() while true do task.wait(t.every) local n=0 for _,e in ipairs(foes) do if e.temp==t then n=n+1 end end if n<t.max and next(S) then foe(t,t) end end end)
	end
end
--[[ cars ]]
local gates,zones={},{} for _,t in ipairs(T) do if t.t=="gate" then table.insert(gates,t) elseif t.t=="zone" then table.insert(zones,t) end end
local C=--C--
local garage=Instance.new("Folder") garage.Name="Cars" garage.Parent=root
local function newcar(p,at)
	local s=S[p] if s.car then s.car:Destroy() end
	local car=Instance.new("Model") car.Name=p.Name.." car" car:SetAttribute("Driver",p.UserId) car:SetAttribute("Fast",1)
	local base=at*CFrame.Angles(0,math.pi,0) --[[ the car looks along +Z ]]
	local b=Instance.new("Part") b.Name="Chassis" b.Size=Vector3.new(4,1.4,9) b.Transparency=1 b.CFrame=base*CFrame.new(0,2,0) b.CustomPhysicalProperties=PhysicalProperties.new(1,0,.1,100,1) b.Parent=car car.PrimaryPart=b
	local function join2(q,cf) q.Anchored=false q.CanCollide=false q.Massless=true q.CFrame=base*cf q.Parent=car local w=Instance.new("Weld") w.Part0=b w.Part1=q w.C0=CFrame.new(0,-2,0)*cf w.Parent=q return w end
	for _,x in ipairs({1.7,-1.7}) do for _,z in ipairs({2.9,-2.9}) do local q=Instance.new("Part") q.Shape=Enum.PartType.Ball q.Size=Vector3.new(2,2,2) q.Transparency=1 q.CustomPhysicalProperties=PhysicalProperties.new(1,0,0,100,1) join2(q,CFrame.new(x,1,z)) q.CanCollide=true end end
	local paint=({"e8503a","3f9be8","f2c14e","6fbf5a","c27bff","ff8a5c"})[p.UserId%6+1]
	for _,r in ipairs(C) do local q=Instance.new(r[1]=="Wedge" and "WedgePart" or "Part") if r[1]=="Ball" or r[1]=="Cylinder" then q.Shape=Enum.PartType[r[1]] end
		q.Size=Vector3.new(r[4],r[5],r[6]) q.Material=Enum.Material[r[2]] q.Color=Color3.fromHex(r[3]=="e8503a" and paint or r[3]) q.Transparency=r[19]
		local cf=CFrame.new(r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],r[15],r[16],r[17],r[18]) local k=r[20]
		if k then local hub=CFrame.new(k.X,k.Y,k.Z) local w=join2(q,hub*cf) w.Name="Wheel" w:SetAttribute("Hub",CFrame.new(0,-2,0)*hub) w:SetAttribute("Rel",cf) w:SetAttribute("Front",k.Z>0) else join2(q,cf) end end
	local seat=Instance.new("VehicleSeat") seat.Name="Seat" seat.Size=Vector3.new(2,.6,2) seat.Transparency=1 seat.HeadsUpDisplay=false seat.MaxSpeed=0 seat.Torque=0 join2(seat,CFrame.new(0,1.3,-.6)*CFrame.Angles(0,math.pi,0))
	car.Parent=garage s.car=car legs(p) return car,seat
end
--[[ everything that moves ]]
Run.Heartbeat:Connect(function(dt)
	local now=os.clock()
	for _,o in ipairs(parts) do
		local off,vel=Vector3.zero,Vector3.zero
		if o.m then local a=now/o.t*math.pi off=o.m*(.5-.5*math.cos(a)) vel=o.m*(.5*math.sin(a)*math.pi/o.t) end
		if o.bob then off=off+Vector3.new(0,math.sin(now*1.6)*o.bob,0) end
		local cf=o.cf
		if o.sp then local h=CFrame.new(o.home) local r=o.sp*math.rad(now%3600) cf=h*CFrame.Angles(r.X,r.Y,r.Z)*h:Inverse()*cf end
		o.p.CFrame=cf+off o.p.AssemblyLinearVelocity=vel
	end
	for n=#foes,1,-1 do local e=foes[n] local t=e.t
		if t.kind=="chase" then
			local best,to=26,e.home
			for p in pairs(S) do local r=p.Character and p.Character:FindFirstChild("HumanoidRootPart") if r and (r.Position-e.pos).Magnitude<best and (r.Position-e.home).Magnitude<34 then best=(r.Position-e.pos).Magnitude to=r.Position end end
			local d=Vector3.new(to.X-e.pos.X,0,to.Z-e.pos.Z) if d.Magnitude>.5 then e.pos=e.pos+d.Unit*math.min(d.Magnitude,t.speed*dt) end
		else local k=.5-.5*math.cos(now*t.speed/math.max(1,t.to.Magnitude)*math.pi/1+e.ph) e.pos=e.home+t.to*k end
		e.p.CFrame=CFrame.new(e.pos)
		for p,s in pairs(S) do local c=p.Character local r=c and c:FindFirstChild("HumanoidRootPart") local h=c and c:FindFirstChildOfClass("Humanoid")
			if r and h and h.Health>0 and not s.won then local d=r.Position-e.pos
				if Vector3.new(d.X,0,d.Z).Magnitude<t.size/2+1.3 and math.abs(d.Y)<t.size/2+3.2 then
					if d.Y>2 and r.AssemblyLinearVelocity.Y<-4 then s.beaten=s.beaten+1 s.safe=now+.5 r.AssemblyLinearVelocity=Vector3.new(r.AssemblyLinearVelocity.X,50,r.AssemblyLinearVelocity.Z) e.p:Destroy() table.remove(foes,n) break else hurt(p,h) end
				end end end
	end
	for p,s in pairs(S) do
		s.cash=s.cash+s.income*dt
		local c=p.Character local r=c and c:FindFirstChild("HumanoidRootPart") local h=c and c:FindFirstChildOfClass("Humanoid")
		if r and h and h.Health>0 and r.Position.Y<G.water then h.Health=0 end
		local time=now-s.start
		if not s.won then
			if s.car and s.car.PrimaryPart and r then --[[ laps and drift points ]]
				local cp=s.car.PrimaryPart local v=cp.AssemblyLinearVelocity local flat=Vector3.new(v.X,0,v.Z) local fwd=-cp.CFrame.LookVector local slip=flat.Magnitude>14 and math.acos(math.clamp(flat.Unit:Dot(fwd),-1,1)) or 0
				local times=1 for _,z in ipairs(zones) do local d=CFrame.new(z.at)*CFrame.Angles(0,math.rad(z.face),0) local q=d:PointToObjectSpace(r.Position) if math.abs(q.X)<z.size[1]/2 and math.abs(q.Z)<z.size[2]/2 then times=z.times end end
				if slip>.15 and slip<2 then s.chain=s.chain+flat.Magnitude*math.min(slip,1)*6*times*dt s.rest=0 else s.rest=s.rest+dt if s.rest>.8 and s.chain>50 then s.points=s.points+math.floor(s.chain) say(p,"+"..math.floor(s.chain).." drift points") s.chain=0 end end
				local t=gates[s.next] if #gates>1 and t then local q=(CFrame.new(t.at)*CFrame.Angles(0,math.rad(t.face),0)):PointToObjectSpace(r.Position)
					if math.abs(q.X)<t.wide/2+3 and math.abs(q.Z)<5 and math.abs(q.Y)<12 then
						if s.next==1 then if s.round then s.laps=s.laps+1 say(p,"Lap "..s.laps) end s.round=true end
						local a=math.rad(t.face) if Vector3.new(math.sin(a),0,math.cos(a)):Dot(flat)<0 then a=a+math.pi end
						s.back=CFrame.new(t.at+Vector3.new(0,3.5,0))*CFrame.Angles(0,a+math.pi,0) s.next=s.next%#gates+1 end end
			end
			if s.hud then local x=""
				if G.win.laps then x=x.."Lap "..math.min(s.laps+1,G.win.laps).."/"..G.win.laps.."   " end
				if G.win.drift then x=x.."Drift "..math.floor(s.points).."/"..G.win.drift..(s.chain>50 and " +"..math.floor(s.chain) or "").."   " end
				if G.win.coins then x=x.."Coins "..s.coins.."/"..G.win.coins.."   " end
				if G.shop then x=x.."Money "..math.floor(s.cash)..(G.win.cash and "/"..G.win.cash or "").."   " end
				if G.win.defeat then x=x.."Enemies "..s.beaten.."/"..G.win.defeat.."   " end
				if G.lives>0 then x=x.."Lives "..s.lives.."   " end
				local left=G.seconds>0 and G.seconds or G.win.seconds
				s.hud.Text=x..math.floor(left and math.max(0,left-time) or time).." s" end
			if s.stat then s.stat.Value=s.coins end
			if not G.win.reach and not missing(s) then win(p)
			elseif G.seconds>0 and time>G.seconds and not (G.win.seconds and G.win.seconds>=G.seconds) then fresh(s) say(p,"Time is up. Once more!") p:LoadCharacter() end
		end
	end
end)
local function join(p)
	local s={} fresh(s) S[p]=s
	local l=Instance.new("Folder") l.Name="leaderstats" l.Parent=p local c=Instance.new("IntValue") c.Name="Coins" c.Parent=l s.stat=c
	local gui=Instance.new("ScreenGui") gui.Name="GameHud" gui.ResetOnSpawn=false gui.Parent=p:WaitForChild("PlayerGui")
	local function text(y,size) local t=Instance.new("TextLabel") t.Size=UDim2.new(1,0,0,36) t.Position=UDim2.new(0,0,0,y) t.BackgroundTransparency=1 t.TextColor3=Color3.new(1,1,1) t.TextStrokeTransparency=.5 t.TextSize=size t.Font=Enum.Font.GothamBold t.Text="" t.Parent=gui return t end
	s.hud=text(6,20) s.msg=text(48,24) say(p,G.goal)
	local function body(ch)
		local h=ch:WaitForChild("Humanoid") local r=ch:WaitForChild("HumanoidRootPart") legs(p) task.wait(.1) ch:PivotTo(s.back) s.safe=os.clock()+1.5 r.AssemblyLinearVelocity=Vector3.zero
		if G.car then local car,seat=newcar(p,s.back) task.wait(.1) seat:Sit(h) pcall(function() car.PrimaryPart:SetNetworkOwner(p) end) end
		h.Died:Connect(function() if G.lives>0 and not s.won then s.lives=s.lives-1 if s.lives<=0 then fresh(s) say(p,"Out of lives. From the top!") end end end)
	end
	p.CharacterAdded:Connect(body) if p.Character then task.spawn(body,p.Character) end
end
Players.PlayerAdded:Connect(join) Players.PlayerRemoving:Connect(function(p) if S[p] and S[p].car then S[p].car:Destroy() end S[p]=nil end)
for _,p in ipairs(Players:GetPlayers()) do task.spawn(join,p) end
`;
const CLIENT = `--[[ Drives your own car: engine, grip, handbrake and the two cameras. Change the three numbers as you like. ]]
local SPEED,GRIP,view=--SPEED--,--GRIP--,--TOP--
local Players=game:GetService("Players") local Run=game:GetService("RunService") local Act=game:GetService("ContextActionService")
local me=Players.LocalPlayer local hand,turn,wheel,rolled,slide=false,0,0,0,false
Act:BindAction("Drift",function(_,st) hand=st==Enum.UserInputState.Begin return Enum.ContextActionResult.Sink end,true,Enum.KeyCode.Space,Enum.KeyCode.ButtonB)
Act:SetTitle("Drift","Drift") Act:SetPosition("Drift",UDim2.new(1,-130,1,-150))
Act:BindAction("CarView",function(_,st) if st==Enum.UserInputState.Begin then view=view=="tilt" and "top" or view=="top" and "chase" or "tilt" end end,true,Enum.KeyCode.C,Enum.KeyCode.ButtonY)
Act:SetTitle("CarView","View") Act:SetPosition("CarView",UDim2.new(1,-90,1,-230))
local look=nil
Run.RenderStepped:Connect(function(dt)
	local ch=me.Character local h=ch and ch:FindFirstChildOfClass("Humanoid") local seat=h and h.SeatPart local cam=workspace.CurrentCamera
	if not seat or not seat:IsA("VehicleSeat") or not seat.Parent:GetAttribute("Driver") then if cam.CameraType==Enum.CameraType.Scriptable then cam.CameraType=Enum.CameraType.Custom end return end
	h:SetStateEnabled(Enum.HumanoidStateType.Jumping,false)
	local car=seat.Parent local b=car.PrimaryPart dt=math.min(dt,.05)
	local fast=SPEED*(car:GetAttribute("Fast") or 1) local gas,steer=seat.ThrottleFloat,seat.SteerFloat
	local rp=RaycastParams.new() rp.FilterDescendantsInstances={car,ch} rp.FilterType=Enum.RaycastFilterType.Exclude
	local ground=workspace:Raycast(b.Position,Vector3.new(0,-4,0),rp)
	local fwd=-b.CFrame.LookVector fwd=Vector3.new(fwd.X,0,fwd.Z) if fwd.Magnitude<.1 then return end fwd=fwd.Unit local side=Vector3.new(fwd.Z,0,-fwd.X)
	local v=b.AssemblyLinearVelocity local f,l=v:Dot(fwd),v:Dot(side) local speed=math.sqrt(f*f+l*l) local slip=speed>4 and math.atan2(l,math.abs(f)) or 0 local a=math.abs(slip)
	wheel=wheel+(steer-wheel)*math.min(1,dt*9)
	if ground then
		if hand and speed>13 then slide=true elseif slide and not hand and (a<.1 or speed<9) then slide=false end
		local want=-steer*math.min(1,speed/13)*(slide and 2.55 or 2.15*(1-.38*math.min(1,speed/fast)))*(f<-1 and -1 or 1)
		if slide then local s=slip>0 and 1 or -1 if -s*want>0 then want=want*math.max(0,1-math.max(0,a-.5)/.42) end want=want+s*a*((math.abs(steer)<.15 or a>1) and 2.3 or .55) end
		turn=turn+(want-turn)*math.min(1,dt*(slide and 5.5 or 10))
		if gas>0 then if f<fast then f=f+gas*SPEED*(f<0 and 1.5 or .78)*math.max(.06,1-math.max(0,f)/fast)*dt end
		elseif gas<0 then if f>1 then f=math.max(0,f+78*gas*dt) else f=math.max(-SPEED*.3,f+gas*34*dt) end end
		f=f*math.exp(-dt*(hand and .55 or gas~=0 and .05 or .55)) if f>fast then f=f+(fast-f)*math.min(1,dt*2.2) end
		local lost=l*(1-math.exp(-(hand and .85 or slide and 1.15+GRIP*2.2 or 11)*dt)) l=l-lost if slide and gas>0 then f=f+math.abs(lost)*.62*(f<0 and -1 or 1) end
		local n=fwd*f+side*l b.AssemblyLinearVelocity=Vector3.new(n.X,v.Y,n.Z) local w=b.AssemblyAngularVelocity b.AssemblyAngularVelocity=Vector3.new(w.X*.9,turn,w.Z*.9)
	end
	rolled=rolled+f*dt
	for _,w in ipairs(car:GetDescendants()) do if w.Name=="Wheel" and w:IsA("Weld") then w.C0=w:GetAttribute("Hub")*CFrame.Angles(0,w:GetAttribute("Front") and -wheel*.5 or 0,0)*CFrame.Angles(rolled,0,0)*w:GetAttribute("Rel") end end
	if view~="chase" then cam.CameraType=Enum.CameraType.Scriptable local at=b.Position+Vector3.new(v.X,0,v.Z)*.28 look=look and look:Lerp(at,1-math.exp(-dt*4.5)) or at cam.FieldOfView=48 cam.CFrame=CFrame.lookAt(look+(view=="top" and Vector3.new(0,74,8) or Vector3.new(0,49,38)),look,Vector3.new(0,0,-1))
	else look=nil cam.FieldOfView=70 if cam.CameraType==Enum.CameraType.Scriptable then cam.CameraType=Enum.CameraType.Custom end end
end)
`;
const turned = (list, t) => { const r = t.face * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return list.map(q => { const [x, y, z] = q.at, a = q.rot || [0, 0, 0]; return clean({ ...q, at: [t.at[0] + x * c + z * s, t.at[1] + y, t.at[2] - x * s + z * c], rot: [a[0], a[1] + t.face, a[2]], solid: false }); }).filter(Boolean); };
function carRows(car) { const P = carParts(car.style, '#e8503a', car.trim), body = rows(P.body.map(clean).filter(Boolean)); return [...body, ...P.at.flatMap(([X, Y, Z]) => rows(P.wheel.map(clean).filter(Boolean), () => `,{X=${f(X)},Y=${f(Y)},Z=${f(Z)}}`))]; }
/* light, haze and little lives: Roblox's own versions of our effects */
const FLOCK = { fireflies: ['ffe27a', .25, 1, 1.5], petals: ['ffb7cf', .35, 0, 1.2], leaves: ['d98a3d', .4, 0, 1.2], snow: ['ffffff', .22, 0, 3], embers: ['ff8a3d', .2, 1, -2], dust: ['fff1d0', .12, .4, .2], butterflies: ['ff8a5c', .5, 0, 0], bees: ['f2c14e', .3, 0, 0] };
function air(g, swarms) {
  const clock = { morning: 8.5, noon: 13, sunset: 17.7, night: 23 }[g.time] ?? 13;
  return `local L=game:GetService("Lighting") L.ClockTime=${clock} L.ExposureCompensation=${f(Math.log2(g.exposure ?? 1))} L.ShadowSoftness=${f(.2 + (g.soft || 0) * .8)}
local function fx(kind,set) local e=L:FindFirstChildOfClass(kind) or Instance.new(kind) for k,v in pairs(set) do e[k]=v end e.Parent=L end
fx("Atmosphere",{Density=${f(.28 + (g.fog || 0) * .3)},Haze=${f(1 + (g.fog || 0) * 4)},Glare=${f(.3 * (g.rays ?? 1))}})
fx("BloomEffect",{Intensity=${f(.6 * (g.bloom ?? 1))},Size=28,Threshold=1.6}) fx("SunRaysEffect",{Intensity=${f(Math.min(1, .08 * (g.rays ?? 1)))},Spread=.8}) fx("ColorCorrectionEffect",{Contrast=.08,Saturation=.1})
` + swarms.filter(s => FLOCK[s.kind]).slice(0, 12).map(s => { const [c, size, glow, fall] = FLOCK[s.kind], r = s.radius || 10; return `do local p=Instance.new("Part") p.Name="Swarm ${s.kind}" p.Anchored=true p.CanCollide=false p.CanTouch=false p.CanQuery=false p.Transparency=1 p.Size=Vector3.new(${f(r * 2)},${f(r)},${f(r * 2)}) p.Position=${v3(s.at)} p.Parent=model
	local e=Instance.new("ParticleEmitter") e.Color=ColorSequence.new(Color3.fromHex("${s.color ? s.color.slice(1) : c}")) e.Size=NumberSequence.new(${size}) e.LightEmission=${glow} e.Rate=${f(Math.min(60, (s.count || 60) / 6))} e.Lifetime=NumberRange.new(5,8) e.Speed=NumberRange.new(.4,1.6) e.SpreadAngle=Vector2.new(180,180) e.Acceleration=Vector3.new(0,${f(-fall * .4)},0) e.Rotation=NumberRange.new(0,360) e.RotSpeed=NumberRange.new(-60,60) e.Parent=p end
`; }).join('');
}
export function gameLuau(spec) {
  const g = spec.game, car = g.ride === 'car', swarms = [], all = [...spec.base, ...spec.parts, ...spec.things.filter(t => t.t === 'gate' || t.t === 'zone').flatMap(t => turned(LOOKS[t.t]({ ...t, first: t === spec.things.find(x => x.t === 'gate') }), t))].filter(o => o.p !== 'swarm' || (swarms.push(o), false)), K = o => { const a = []; if (o.id) a.push(`Id=${str(o.id)}`); if (o.hidden) a.push('Off=true'); if (o.solid === false) a.push('Solid=false'); if (o.hurt) a.push('Hurt=true'); if (o.fall) a.push('Fall=true'); if (o.bounce) a.push(`Bounce=${f(o.bounce)}`); if (o.move) a.push(`Move=${v3(o.move.to)},Time=${f(o.move.time)}`); if (o.spin) a.push(`Spin=${v3(o.spin)}`); if (o.bob) a.push(`Bob=${f(o.bob)}`); return a; };
  const list = rows(all, (o, k) => { if (!special(o) && o.solid !== false) return ''; const a = K(o); if (o.spin) a.push(`Home=${v3(o.pivot || spots(o)[k] || o.at)}`); return `,{${a}}`; }).slice(0, 3000); if (car) for (const o of all) if (o.p === 'road' && o.solid !== false) list.push(...rows(roadWalls(o, clean)).map(r => r.replace(/,[\d.]+\}$/, ',1}'))); // unseen walls, so nobody hops the barriers
  const T = spec.things.map(({ n, step, radius, sweep, start, ...t }) => { const o = Object.entries(t).filter(([k, v]) => v != null && !['at', 'to'].includes(k)).map(([k, v]) => `${k}=${lua(k === 'color' ? v.slice(1) : v)}`); o.push(t.t === 'coin' ? `spots={${spots({ n, step, radius, sweep, start, ...t }).map(v3)}}` : `at=${v3(t.at)}`); if (t.to) o.push(`to=${v3(t.to)}`); return `\t{${o}}`; });
  const wet = !['meadow', 'canyon', 'snow', 'jungle'].includes(g.stage), lvl = g.stage === 'sea' ? 0 : -.9, land = { island: 'Grass', meadow: 'Grass', jungle: 'LeafyGrass', canyon: 'Sandstone', snow: 'Snow' }[g.stage], safe = g.name.replace(/[^\w \-]/g, '').trim() || 'Game';
  const code = SERVER.replace('--G--', () => `{car=${car},goal=${str(g.goal)},start=${v3(g.start)},face=${f(g.face)},speed=${f(g.speed)},jump=${f(g.jump)},lives=${g.lives},seconds=${g.seconds},water=${wet ? f(lvl - .2) : -60},shop=${spec.things.some(t => t.t === 'shop')},win=${lua(g.win)}}`).replace('--T--', () => `{\n${T.join(',\n')}\n}`).replace('--C--', () => car ? `{\n${carRows(g.car).join(',\n')}\n}` : '{}');
  return `--[[ ${safe}, the whole game: ${list.length} parts and the rules. Start from an empty Baseplate place and delete the Baseplate.
In Roblox Studio: View > Command Bar, paste, Enter, then press Play. ]]
local P={
${list.join(',\n')}
}
local model=Instance.new("Model") model.Name="${safe}"
for _,r in ipairs(P) do
	local shape=r[1]
	local p=Instance.new(shape=="Wedge" and "WedgePart" or "Part")
	if shape=="Ball" or shape=="Cylinder" then p.Shape=Enum.PartType[shape] end
	p.Size=Vector3.new(r[4],r[5],r[6])
	p.CFrame=CFrame.new(r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],r[15],r[16],r[17],r[18])
	p.Material=Enum.Material[r[2]] p.Color=Color3.fromHex(r[3]) p.Transparency=r[19]
	if shape=="Ellipsoid" then local m=Instance.new("SpecialMesh") m.MeshType=Enum.MeshType.Sphere m.Parent=p end
	p.Anchored=true p.TopSurface=Enum.SurfaceType.Smooth p.BottomSurface=Enum.SurfaceType.Smooth
	local k=r[20]
	if k then
		p:SetAttribute("Special",true) p:SetAttribute("See",r[19]) for n,v in pairs(k) do p:SetAttribute(n,v) end
		if k.Solid==false then p.CanCollide=false end
		if k.Off then p.CanCollide=false p.CanTouch=false p.Transparency=1 end
	end
	p.Parent=model
end
local land=workspace.Terrain
${wet ? `land:FillBlock(CFrame.new(0,${f(lvl - 10)},0),Vector3.new(600,20,600),Enum.Material.Water)\n` : ''}${land ? `${wet ? `land:FillCylinder(CFrame.new(0,-9.5,0),16,${f(g.size + 6)},Enum.Material.Sand)\n` : ''}land:FillCylinder(CFrame.new(0,-8,0),16,${f(wet ? g.size + 1 : g.size + 120)},Enum.Material.${land})\n` : ''}local rules=Instance.new("Script") rules.Name="GameRules" rules.Source=[==[
${code}]==]
rules.Parent=model
${car ? `local old=game:GetService("StarterPlayer").StarterPlayerScripts:FindFirstChild("CarDriver") if old then old:Destroy() end
local drive=Instance.new("LocalScript") drive.Name="CarDriver" drive.Source=[==[
${CLIENT.replace('--TOP--', `"${g.view}"`).replace('--SPEED--', f(g.speed)).replace('--GRIP--', f(g.car.grip))}]==]
drive.Parent=game:GetService("StarterPlayer").StarterPlayerScripts
` : ''}${air(g, swarms)}model.Parent=workspace
game:GetService("Selection"):Set({model})
game:GetService("ChangeHistoryService"):SetWaypoint("Add ${safe}")
print("Added ${safe}: "..#P.." parts. Press Play to try it.")
`;
}
