-- Providers and categories only. Courses are added in Phase 4 after each one is checked.
insert into public.providers (name, slug, website_url) values
 ('NPTEL','nptel','https://nptel.ac.in'),
 ('SWAYAM','swayam','https://swayam.gov.in'),
 ('The BACnet Institute','bacnet-institute','https://bacnet.org/tbi'),
 ('Microsoft Learn','microsoft-learn','https://learn.microsoft.com/training'),
 ('Cisco Networking Academy','cisco-netacad','https://www.netacad.com'),
 ('Schneider Electric University','schneider-electric','https://university.se.com'),
 ('Tridium University','tridium','https://www.tridium.com/us/en/services-support/tridium-university'),
 ('Coursera','coursera','https://www.coursera.org'),
 ('edX','edx','https://www.edx.org'),
 ('Udemy','udemy','https://www.udemy.com')
on conflict (slug) do nothing;

insert into public.course_categories (name, slug) values
 ('Building Automation','building-automation'),
 ('Electrical and Energy','electrical-energy'),
 ('Networking and Cybersecurity','networking-security'),
 ('Programming and Data','programming-data'),
 ('Cloud and IT','cloud-it'),
 ('Management and Professional Skills','professional-skills')
on conflict (slug) do nothing;
