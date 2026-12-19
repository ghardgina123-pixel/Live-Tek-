-- 1) Contradição corrigida: o trigger conversations_participants_immutable recusa qualquer troca de
--    participantes, por isso a permissão de UPDATE nessas colunas não tem uso legítimo.
--    As marcas de leitura continuam a ser gravadas apenas por chat_mark_read (SECURITY DEFINER).
REVOKE UPDATE(customer_id, store_id) ON public.conversations FROM authenticated;

-- 2) Aviso duplicado: com a loja offline, o trigger já existente notify_offline_store_owner avisa o
--    lojista ('chat_offline'); este trigger deixava um segundo aviso pela mesma mensagem.
CREATE OR REPLACE FUNCTION public.notify_conversation_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; owner uuid; store_online boolean; recipient uuid; sender_label text; snippet text;
BEGIN
 SELECT * INTO c FROM public.conversations WHERE id=NEW.conversation_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT s.owner_id, COALESCE(s.is_online,false) INTO owner, store_online FROM public.stores s WHERE s.id=c.store_id;
 IF c.customer_id=NEW.sender_id THEN
  recipient:=owner;
  IF NOT COALESCE(store_online,false) THEN RETURN NEW; END IF;
  SELECT p.display_name INTO sender_label FROM public.profiles p WHERE p.id=NEW.sender_id;
  sender_label:=COALESCE(NULLIF(btrim(sender_label),''),'um cliente');
 ELSE
  recipient:=c.customer_id;
  SELECT s.name INTO sender_label FROM public.stores s WHERE s.id=c.store_id;
  sender_label:=COALESCE(NULLIF(btrim(sender_label),''),'uma loja');
 END IF;
 IF recipient IS NULL OR recipient=NEW.sender_id THEN RETURN NEW; END IF;
 snippet:=left(btrim(NEW.text),160);
 INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
 VALUES(recipient,'chat_message','Nova mensagem de ' || sender_label,snippet,'/chat?c=' || c.id::text,c.id);
 RETURN NEW;
END $$;

-- 3) Função de trigger: não precisa de ser executável por contas.
REVOKE EXECUTE ON FUNCTION public.notify_conversation_message() FROM public, anon, authenticated;