/* A whole game as one script for the Command Bar in Roblox Studio: ground, parts, and a server script with the rules. */
import { rows } from './kit.js';
import { special, spots } from './gamekit.js';
const str = s => '"' + String(s ?? '').replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ').replace(/[\[\]]/g, '') + '"', f = x => String(+(+x).toFixed(3)), v3 = a => `Vector3.new(${a.map(f)})`;
const lua = o => o == null ? 'nil' : Array.isArray(o) ? `{${o.map(lua).join(',')}}` : typeof o === 'object' ? `{${Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => `${k}=${lua(v)}`).join(',')}}` : typeof o === 'string' ? str(o) : typeof o === 'number' ? f(o) : String(o);
const SERVER = `-- The rules of the game. Change the numbers in G and T as you like.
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
	local c=hit and hit.Parent local h=c and c:FindFirstChildOfClass("Humanoid") local p=c and Players:GetPlayerFromCharacter(c)
	if p and h and h.Health>0 and S[p] and not S[p].won then return p,h,S[p] end
end
local function say(p,text) local s=S[p] if s and s.msg then s.msg.Text=text local n=(s.n or 0)+1 s.n=n task.delay(3,function() if s.n==n and s.msg then s.msg.Text="" end end) end end
local function missing(s)
	local w=G.win
	if w.coins and s.coins<w.coins then return (w.coins-s.coins).." more coins" end
	if w.cash and s.cash<w.cash then return math.ceil(w.cash-s.cash).." more in the bank" end
	if w.defeat and s.beaten<w.defeat then return (w.defeat-s.beaten).." more enemies" end
	if w.seconds and os.clock()-s.start<w.seconds then return math.ceil(w.seconds-os.clock()+s.start).." more seconds" end
end
local function fresh(s) s.coins=0 s.cash=0 s.beaten=0 s.income=0 s.lives=G.lives s.start=os.clock() s.back=CFrame.new(G.start+Vector3.new(0,3.5,0))*CFrame.Angles(0,math.rad(G.face+180),0) s.won=false s.speed=1 s.jump=1 s.bought={} end
local function win(p) local s=S[p] if s.won then return end s.won=true say(p,"You made it in "..math.floor(os.clock()-s.start).." seconds!") task.delay(8,function() if S[p]==s then fresh(s) p:LoadCharacter() end end) end
local function legs(p) local s=S[p] local h=p.Character and p.Character:FindFirstChildOfClass("Humanoid") if s and h then h.UseJumpPower=false h.WalkSpeed=G.speed*s.speed*(s.fast or 1) h.JumpHeight=G.jump*s.jump*(s.high or 1) end end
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
			if s.hud then local x=""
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
		h.Died:Connect(function() if G.lives>0 and not s.won then s.lives=s.lives-1 if s.lives<=0 then fresh(s) say(p,"Out of lives. From the top!") end end end)
	end
	p.CharacterAdded:Connect(body) if p.Character then task.spawn(body,p.Character) end
end
Players.PlayerAdded:Connect(join) Players.PlayerRemoving:Connect(function(p) S[p]=nil end)
for _,p in ipairs(Players:GetPlayers()) do task.spawn(join,p) end
`;
export function gameLuau(spec) {
  const g = spec.game, all = [...spec.base, ...spec.parts], K = o => { const a = []; if (o.id) a.push(`Id=${str(o.id)}`); if (o.hidden) a.push('Off=true'); if (o.solid === false) a.push('Solid=false'); if (o.hurt) a.push('Hurt=true'); if (o.fall) a.push('Fall=true'); if (o.bounce) a.push(`Bounce=${f(o.bounce)}`); if (o.move) a.push(`Move=${v3(o.move.to)},Time=${f(o.move.time)}`); if (o.spin) a.push(`Spin=${v3(o.spin)}`); if (o.bob) a.push(`Bob=${f(o.bob)}`); return a; };
  const list = rows(all, (o, k) => { if (!special(o) && o.solid !== false) return ''; const a = K(o); if (o.spin) a.push(`Home=${v3(o.pivot || spots(o)[k] || o.at)}`); return `,{${a}}`; }).slice(0, 3000);
  const T = spec.things.map(({ n, step, radius, sweep, start, ...t }) => { const o = Object.entries(t).filter(([k, v]) => v != null && !['at', 'to'].includes(k)).map(([k, v]) => `${k}=${lua(k === 'color' ? v.slice(1) : v)}`); o.push(t.t === 'coin' ? `spots={${spots({ n, step, radius, sweep, start, ...t }).map(v3)}}` : `at=${v3(t.at)}`); if (t.to) o.push(`to=${v3(t.to)}`); return `\t{${o}}`; });
  const wet = !['meadow', 'canyon', 'snow'].includes(g.stage), lvl = g.stage === 'sea' ? 0 : -.9, land = { island: 'Grass', meadow: 'Grass', canyon: 'Sandstone', snow: 'Snow' }[g.stage], safe = g.name.replace(/[^\w \-]/g, '').trim() || 'Game';
  const code = SERVER.replace('--G--', () => `{goal=${str(g.goal)},start=${v3(g.start)},face=${f(g.face)},speed=${f(g.speed)},jump=${f(g.jump)},lives=${g.lives},seconds=${g.seconds},water=${wet ? f(lvl - .2) : -60},shop=${spec.things.some(t => t.t === 'shop')},win=${lua(g.win)}}`).replace('--T--', () => `{\n${T.join(',\n')}\n}`);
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
model.Parent=workspace
game:GetService("Selection"):Set({model})
game:GetService("ChangeHistoryService"):SetWaypoint("Add ${safe}")
print("Added ${safe}: "..#P.." parts. Press Play to try it.")
`;
}
