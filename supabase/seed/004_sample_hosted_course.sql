-- Phase 8: one original hosted sample course. Safe to run again; edits you make are kept.
begin;
insert into public.providers (name, slug, website_url) values ('Learning Hub', 'learning-hub', 'https://abhijith97-web.github.io/learning-hub/') on conflict (slug) do nothing;
insert into public.courses (id, provider_id, category_id, title, slug, level, delivery, price_type, price_note, certificate_type, is_hosted, description, syllabus, topics, status, verified_at)
select 'c8000000-0000-4000-8000-000000000001', p.id, g.id, 'BMS and BACnet Foundations (sample course)', 'bms-bacnet-foundations', 'beginner', 'self_paced', 'free', 'Hosted in Learning Hub.', 'none', true,
 'A short introduction to building management systems and BACnet, with lessons and a quiz.',
 '1. BMS building blocks: levels, points and signals.
2. BACnet essentials: objects, services, priorities and a quiz.',
 array['BMS','BACnet','building automation'], 'published', now()
from public.providers p, public.course_categories g where p.slug = 'learning-hub' and g.slug = 'building-automation'
on conflict do nothing;
insert into public.course_modules (id, course_id, title, position) values ('c8010000-0000-4000-8000-000000000001','c8000000-0000-4000-8000-000000000001','BMS building blocks',1) on conflict do nothing;
insert into public.course_modules (id, course_id, title, position) values ('c8010000-0000-4000-8000-000000000002','c8000000-0000-4000-8000-000000000001','BACnet essentials',2) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000001','c8010000-0000-4000-8000-000000000001','What a BMS does','text','A Building Management System (BMS) monitors and controls building services such as air conditioning, ventilation, pumps, lighting and energy meters.

It is usually described in three levels:
- Field level: sensors and actuators on the equipment.
- Automation level: controllers that run the control logic.
- Management level: servers and workstations for graphics, alarms, schedules and trends.

A well designed controller keeps running its own logic if the management server is offline.',null,1) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000002','c8010000-0000-4000-8000-000000000001','Points and signals','text','Each signal a controller reads or drives is called a point. There are four basic kinds:
- Analog input (AI): a measured value, such as supply air temperature.
- Analog output (AO): a variable command, such as valve position.
- Digital input (DI): a two-state status, such as fan running.
- Digital output (DO): an on or off command, such as fan start.

Common analog signals are 0-10 V and 4-20 mA. Because a 4-20 mA loop starts at 4 mA, a reading of 0 mA points to a broken loop or lost power rather than a low value.',null,2) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000003','c8010000-0000-4000-8000-000000000002','Objects and properties','text','BACnet is a communication protocol for building automation, published as ASHRAE Standard 135 and ISO 16484-5.

A BACnet device presents its data as objects, such as Analog Input or Binary Output. Each object has properties, such as Object_Name and Present_Value.

Every device has a Device object whose instance number must be unique across the whole BACnet network.',null,1) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000004','c8010000-0000-4000-8000-000000000002','Services, priorities and networks','text','Devices talk using services. Who-Is and I-Am find devices. ReadProperty and WriteProperty read and change values. Change of Value (COV) subscriptions report changes without constant polling.

Commandable objects have a priority array with 16 levels. Level 1 is the highest. Releasing a command (writing Null at that priority) lets the next one take over.

Two common networks are BACnet/IP, which by default uses UDP port 47808, and MS/TP, which runs over RS-485.',null,2) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000005','c8010000-0000-4000-8000-000000000002','Check your knowledge','text','Answer all the questions. You need 75% to pass and have 5 attempts.',null,3) on conflict do nothing;
insert into public.lessons (id, module_id, title, type, body, url, position) values ('c8020000-0000-4000-8000-000000000006','c8010000-0000-4000-8000-000000000002','Further study','link','The BACnet Institute offers free courses if you want to go further.','https://thebacnetinstitute.org/courses-overview/',4) on conflict do nothing;
insert into public.assessments (id, lesson_id, title, pass_mark, max_attempts) values ('c8030000-0000-4000-8000-000000000001','c8020000-0000-4000-8000-000000000005','Foundations quiz',75,5) on conflict do nothing;
insert into public.assessment_questions (id, assessment_id, prompt, options, position) values ('c8040000-0000-4000-8000-000000000001','c8030000-0000-4000-8000-000000000001','Which point type would you use for a fan running status?','["Analog input", "Digital input", "Digital output", "Analog output"]'::jsonb,1) on conflict do nothing;
insert into public.assessment_answer_keys (question_id, correct_option) values ('c8040000-0000-4000-8000-000000000001',1) on conflict do nothing;
insert into public.assessment_questions (id, assessment_id, prompt, options, position) values ('c8040000-0000-4000-8000-000000000002','c8030000-0000-4000-8000-000000000001','What does a reading of 0 mA on a 4-20 mA loop usually indicate?','["A very low temperature", "A broken loop or lost power", "A fully closed valve", "Normal operation"]'::jsonb,2) on conflict do nothing;
insert into public.assessment_answer_keys (question_id, correct_option) values ('c8040000-0000-4000-8000-000000000002',1) on conflict do nothing;
insert into public.assessment_questions (id, assessment_id, prompt, options, position) values ('c8040000-0000-4000-8000-000000000003','c8030000-0000-4000-8000-000000000001','Which BACnet priority level is the highest?','["16", "8", "1", "10"]'::jsonb,3) on conflict do nothing;
insert into public.assessment_answer_keys (question_id, correct_option) values ('c8040000-0000-4000-8000-000000000003',2) on conflict do nothing;
insert into public.assessment_questions (id, assessment_id, prompt, options, position) values ('c8040000-0000-4000-8000-000000000004','c8030000-0000-4000-8000-000000000001','Which services are used to find devices on a BACnet network?','["ReadProperty and WriteProperty", "Who-Is and I-Am", "COV subscriptions", "Alarm acknowledgement"]'::jsonb,4) on conflict do nothing;
insert into public.assessment_answer_keys (question_id, correct_option) values ('c8040000-0000-4000-8000-000000000004',1) on conflict do nothing;
commit;
