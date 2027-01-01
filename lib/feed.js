import crypto from "node:crypto";
import { FEED_SCHEMA, FEED_REPLIES_SCHEMA, FEED_REACTIONS_SCHEMA } from "./feed-schema.js";

const reactionKinds=new Set(["like","love","care","haha","wow","sad","angry"]);

export function feedOperations({ q, need, bad, forbid, isAdmin, canonCity, throttle, notifyUser }) {
  let ready;
  async function ensure() {
    if (!ready) ready = (async () => {
      const row = (await q("select to_regclass('public.feed_posts') as name"))[0];
      if (!row?.name) await q(FEED_SCHEMA);
      const column = (await q("select 1 from information_schema.columns where table_schema='public' and table_name='feed_comments' and column_name='parent_id'"))[0];
      if (!column) await q(FEED_REPLIES_SCHEMA);
      const reactions = (await q("select 1 from information_schema.columns where table_schema='public' and table_name='feed_likes' and column_name='reaction'"))[0];
      if (!reactions) await q(FEED_REACTIONS_SCHEMA);
    })().catch(e => { ready = null; throw e; });
    return ready;
  }
  const text = (v, n) => String(v ?? "").trim().slice(0, n);
  const id = v => { const x = text(v, 80); if (!/^[a-f0-9-]{36}$/.test(x)) throw bad("Mã bài viết không hợp lệ."); return x; };
  const cell = (lat, lng) => {
    if (lat == null || lng == null) return [null, null];
    const a = Number(lat), b = Number(lng);
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) throw bad("Vị trí không hợp lệ.");
    return [Math.round(a * 100), Math.round(b * 100)];
  };
  async function visible(post) {
    const r = (await q("select id,author_id,hidden from feed_posts where id=$1", [post]))[0];
    if (!r || r.hidden) throw bad("Bài viết không còn hiển thị.");
    return r;
  }
  async function interactionNotice(uid, actor, post, type, title, body, extra={}) {
    if (!uid || uid === actor.id) return;
    const recipient = (await q("select role from users where id=$1 and account_status='active'", [uid]))[0];
    if (!recipient) return;
    const page = recipient.role === "tho" ? "worker" : recipient.role === "sup" ? "supplier" : "owner";
    await notifyUser(uid, type, title, body, `/${page}.html?post=${post}#bangtin`, { postId:post, actorId:actor.id, ...extra });
  }
  async function reactionSummary(table, key, ids, uid) {
    const result=new Map();if(!ids.length)return result;
    const rows=await q(`select ${key} as id,reaction,count(*) as n,bool_or(user_id=$2) as mine
      from ${table} where ${key}=any($1::text[]) group by ${key},reaction order by count(*) desc,reaction`,[ids,uid]);
    for(const r of rows){if(!result.has(r.id))result.set(r.id,{reactions:[],myReaction:null});
      const s=result.get(r.id);s.reactions.push({kind:r.reaction,count:Number(r.n)});if(r.mine)s.myReaction=r.reaction;}
    return result;
  }
  function reactionKind(value) {
    const kind=value==null?"like":String(value);
    if(!reactionKinds.has(kind))throw bad("Cảm xúc không hợp lệ.");
    return kind;
  }
  return {
    async feed_list(c) {
      const u = need(c); await ensure();
      const city = text(c.a.city, 60);
      const postId = c.a.postId ? id(c.a.postId) : "";
      const [lat,lng] = cell(c.a.lat,c.a.lng), kind = text(c.a.kind, 10);
      if (kind && !["hire","work","share"].includes(kind)) throw bad("Loại bài viết không hợp lệ.");
      const cursor = c.a.cursor;
      const before = cursor && Number.isSafeInteger(cursor.time) && cursor.time > 0 ? cursor.time : null;
      const beforeId = before === null ? "" : id(cursor.id);
      const cities = city && lat === null ? (await q("select distinct city from feed_posts"))
        .map(r=>r.city).filter(v=>canonCity(v)===canonCity(city)) : [];
      const rows = await q(`select p.*,u.name,u.role,u.logo,w.photo,w.id as worker_id, d.km,
        (select count(*) from feed_likes l where l.post_id=p.id) as likes,
        (select count(*) from feed_comments m where m.post_id=p.id) as comments,
        exists(select 1 from feed_likes l where l.post_id=p.id and l.user_id=$1) as liked
        from feed_posts p join users u on u.id=p.author_id left join workers w on w.user_id=u.id and w.moderation_status='approved'
        left join lateral (select case when $4::int is not null and p.lat_cell is not null and p.lng_cell is not null then
          12742 * asin(sqrt(least(1.0, power(sin(radians((p.lat_cell-$4::int)/200.0)),2)
          + cos(radians($4::int/100.0))*cos(radians(p.lat_cell/100.0))*power(sin(radians((p.lng_cell-$5::int)/200.0)),2))))
          else null end as km) d on true
        where not p.hidden and u.account_status='active' and ($2='' or p.kind=$2) and ($9='' or p.id=$9)
        and ($10::boolean=false or p.author_id=$1)
        and ($4::int is null or d.km <= 30)
        and ($4::int is not null or $6::int=0 or p.city=any($3::text[]))
        and ($7::bigint is null or (p.created_at,p.id)<($7::bigint,$8::text))
        order by p.created_at desc,p.id desc limit ${c.a.headOnly===true?1:31}`, [u.id,kind,cities,lat,lng,city?1:0,before,beforeId,postId,c.a.mineOnly===true]);
      const now = Date.now();
      const summaries=await reactionSummary("feed_likes","post_id",rows.slice(0,30).map(r=>r.id),u.id);
      const posts = rows.slice(0,30).map(r => {
        const km = r.km == null ? null : Number(r.km);
        return { id:r.id, author:r.name, role:r.role, photo:r.photo || r.logo || "", workerId:r.worker_id || null,
          mine:r.author_id===u.id, kind:r.kind, title:r.title, body:r.body, city:r.city,
          photos:JSON.parse(r.photos || "[]"), createdAt:Number(r.created_at), boosted:Number(r.boost_until)>now,
          liked:!!r.liked, likes:Number(r.likes), ...(summaries.get(r.id)||{reactions:[],myReaction:null}),
          comments:Number(r.comments), distanceKm:km === null ? null : Math.round(km) };
      });
      const last = posts.at(-1);
      return { city, items:posts, next:rows.length>30&&last?{time:last.createdAt,id:last.id}:null };
    },
    async feed_publish(c) {
      const u = need(c); await ensure();
      const kind = text(c.a.kind,10), title = text(c.a.title,120), body = text(c.a.body,4000), city = text(c.a.city,60);
      if (!["hire","work","share"].includes(kind) || !title || !body || !city) throw bad("Nhập loại bài, tiêu đề, nội dung và tỉnh/thành.");
      const photos = Array.isArray(c.a.photos) ? [...new Set(c.a.photos)] : [];
      if (photos.length > 6 || photos.some(p=>typeof p !== "string" || !/^\/api\/img\?id=[a-f0-9]{24}$/.test(p))) throw bad("Ảnh bài viết không hợp lệ.");
      for (const p of photos) if (!(await q("select id from images where id=$1 and owner_id=$2", [p.slice(12),u.id])).length) throw forbid();
      await throttle("select count(*) as n from feed_posts where author_id=$1 and created_at>$2", [u.id,Date.now()-3600000], 20, "Bạn đăng quá nhiều bài trong một giờ.");
      // Bài viết chỉ dùng tỉnh/thành do người đăng chọn.
      const lat=null,lng=null,post = crypto.randomUUID();
      await q("insert into feed_posts(id,author_id,kind,title,body,city,lat_cell,lng_cell,photos,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [post,u.id,kind,title,body,city,lat,lng,JSON.stringify(photos),Date.now()]);
      return { id:post };
    },
    async feed_like(c) {
      const u = need(c); await ensure(); const post = id(c.a.id), p = await visible(post);
      if (c.a.liked === true) {
        const kind=reactionKind(c.a.reaction);
        const added = await q("insert into feed_likes(post_id,user_id,reaction) values($1,$2,$3) on conflict do nothing returning user_id", [post,u.id,kind]);
        if(!added.length&&c.a.reaction!=null)await q("update feed_likes set reaction=$3 where post_id=$1 and user_id=$2",[post,u.id,kind]);
        if (added.length && p.author_id !== u.id) {
          const recent = (await q("select 1 from notifications where user_id=$1 and type='feed_like' and data->>'postId'=$2 and data->>'actorId'=$3 and created_at>$4 limit 1",
            [p.author_id,post,u.id,Date.now()-86400000]))[0];
          if (!recent) await interactionNotice(p.author_id, u, post, "feed_like", "Bài viết được thích", `${u.name} đã thích bài viết của bạn.`);
        }
      }
      else await q("delete from feed_likes where post_id=$1 and user_id=$2", [post,u.id]);
      return { ok:true };
    },
    async feed_comments(c) {
      need(c); await ensure(); const post = id(c.a.id); await visible(post);
      const cursor=c.a.cursor, before=cursor && Number.isSafeInteger(cursor.time) && cursor.time>0 ? cursor.time : 0;
      const last=before?id(cursor.id):"";
      const rows = await q(`select m.id,m.parent_id,m.body,m.created_at,u.name,u.logo,w.photo, p.name as parent_name
        from feed_comments m join users u on u.id=m.author_id
        left join workers w on w.user_id=u.id and w.moderation_status='approved'
        left join feed_comments pm on pm.id=m.parent_id left join users p on p.id=pm.author_id
        where m.post_id=$1 and u.account_status='active' and (m.created_at,m.id)>($2::bigint,$3::text)
        order by m.created_at,m.id limit 101`, [post,before,last]);
      const summaries=await reactionSummary("feed_comment_reactions","comment_id",rows.slice(0,100).map(r=>r.id),c.user.id);
      const items=rows.slice(0,100).map(r=>({id:r.id,parentId:r.parent_id||null,parentName:r.parent_name||"",
        body:r.body,createdAt:Number(r.created_at),author:r.name,photo:r.photo||r.logo||"",
        ...(summaries.get(r.id)||{reactions:[],myReaction:null})}));
      const end=items.at(-1);
      return { items, next:rows.length>100&&end?{time:end.createdAt,id:end.id}:null };
    },
    async feed_comment(c) {
      const u = need(c); await ensure(); const post = id(c.a.id), p=await visible(post);
      const body = text(c.a.body,1000); if (!body) throw bad("Nhập bình luận.");
      const parent=c.a.parentId?id(c.a.parentId):null;
      const target=parent?(await q("select m.author_id,u.name from feed_comments m join users u on u.id=m.author_id where m.id=$1 and m.post_id=$2",[parent,post]))[0]:null;
      if(parent&&!target) throw bad("Bình luận cần trả lời không thuộc bài viết này.");
      await throttle("select count(*) as n from feed_comments where author_id=$1 and created_at>$2", [u.id,Date.now()-3600000], 100, "Bạn bình luận quá nhiều trong một giờ.");
      const comment=crypto.randomUUID(), now=Date.now();
      await q("insert into feed_comments(id,post_id,author_id,body,created_at,parent_id) values($1,$2,$3,$4,$5,$6)", [comment,post,u.id,body,now,parent]);
      const recipients=new Set([p.author_id,...(target?[target.author_id]:[])]);
      for(const recipient of recipients) await interactionNotice(recipient,u,post,parent?"feed_reply":"feed_comment",
        parent?"Có trả lời bình luận":"Bài viết có bình luận",`${u.name} đã ${parent?"trả lời bình luận":"bình luận"}: ${body}`);
      return { ok:true, item:{id:comment,parentId:parent,parentName:target?.name||"",body,createdAt:now,author:u.name,photo:u.logo||"",reactions:[],myReaction:null} };
    },
    async feed_comment_react(c) {
      const u=need(c);await ensure();const post=id(c.a.id),comment=id(c.a.commentId);await visible(post);
      const target=(await q("select author_id from feed_comments where id=$1 and post_id=$2",[comment,post]))[0];
      if(!target)throw bad("Không tìm thấy bình luận.");
      if(c.a.reaction==null){await q("delete from feed_comment_reactions where comment_id=$1 and user_id=$2",[comment,u.id]);return {ok:true};}
      const kind=reactionKind(c.a.reaction);
      const added=await q("insert into feed_comment_reactions(comment_id,user_id,reaction) values($1,$2,$3) on conflict do nothing returning user_id",[comment,u.id,kind]);
      if(!added.length)await q("update feed_comment_reactions set reaction=$3 where comment_id=$1 and user_id=$2",[comment,u.id,kind]);
      if(added.length&&target.author_id!==u.id){
        const recent=(await q("select 1 from notifications where user_id=$1 and type='feed_comment_reaction' and data->>'commentId'=$2 and data->>'actorId'=$3 and created_at>$4 limit 1",
          [target.author_id,comment,u.id,Date.now()-86400000]))[0];
        if(!recent)await interactionNotice(target.author_id,u,post,"feed_comment_reaction","Bình luận nhận cảm xúc",
          `${u.name} đã bày tỏ cảm xúc với bình luận của bạn.`,{commentId:comment});
      }
      return {ok:true};
    },
    async feed_delete(c) {
      const u = need(c); await ensure(); const post = id(c.a.id);
      const r = await q("delete from feed_posts where id=$1 and author_id=$2 returning id", [post,u.id]);
      if (!r.length) throw forbid(); return { ok:true };
    },
    async feed_report(c) {
      const u = need(c); await ensure(); const post = id(c.a.id); await visible(post);
      const reason = text(c.a.reason,500); if (!reason) throw bad("Nhập lý do báo cáo.");
      await q("insert into feed_reports(post_id,user_id,reason,created_at) values($1,$2,$3,$4) on conflict(post_id,user_id) do update set reason=excluded.reason", [post,u.id,reason,Date.now()]);
      return { ok:true };
    },
    async feed_moderation(c) {
      const u = need(c); if (!isAdmin(u)) throw forbid(); await ensure();
      if (c.a.id) {
        const post = id(c.a.id);
        if (typeof c.a.hidden === "boolean") await q("update feed_posts set hidden=$2 where id=$1", [post,c.a.hidden]);
        return { ok:true };
      }
      const rows = await q("select r.post_id,r.reason,r.created_at,p.title,p.body,p.city,p.hidden,u.name from feed_reports r join feed_posts p on p.id=r.post_id join users u on u.id=p.author_id order by r.created_at desc limit 100");
      return { items:rows.map(r=>({id:r.post_id,reason:r.reason,title:r.title,body:r.body,city:r.city,author:r.name,hidden:r.hidden,createdAt:Number(r.created_at)})) };
    }
  };
}
