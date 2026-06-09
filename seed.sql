insert into borrowers (
  full_name,
  contact_number,
  address,
  id_type,
  id_number,
  occupation,
  emergency_contact,
  id_image_url
) values
  ('Maria Santos', '0917-555-0142', 'Quezon City, Metro Manila', 'UMID', 'UMID-7841-2201', 'Sari-sari store owner', 'Jose Santos - 0917-555-0188', 'https://example.com/ids/maria-santos.jpg'),
  ('Juan Dela Cruz', '0928-555-0199', 'Makati City, Metro Manila', 'Driver License', 'N01-24-882193', 'Delivery rider', 'Ana Dela Cruz - 0928-555-0111', 'https://example.com/ids/juan-dela-cruz.jpg'),
  ('Liza Reyes', '0999-555-0177', 'Pasig City, Metro Manila', 'Passport', 'P1234567A', 'Freelance designer', 'Marco Reyes - 0999-555-0122', 'https://example.com/ids/liza-reyes.jpg')
on conflict do nothing;

insert into loans (
  borrower_id,
  loan_amount,
  interest_fee,
  service_fee,
  amount_paid,
  loan_date,
  due_date,
  payment_status,
  notes
)
select id, 15000, 1500, 300, 0, (current_date - interval '20 days')::date, (current_date + interval '10 days')::date, 'unpaid'::payment_status, 'Working capital loan'
from borrowers where full_name = 'Maria Santos'
union all
select id, 8000, 800, 200, 9000, (current_date - interval '35 days')::date, (current_date - interval '5 days')::date, 'paid'::payment_status, 'Fully paid before follow-up'
from borrowers where full_name = 'Juan Dela Cruz'
union all
select id, 12000, 1200, 250, 2000, (current_date - interval '45 days')::date, (current_date - interval '7 days')::date, 'overdue'::payment_status, 'Partial payment received'
from borrowers where full_name = 'Liza Reyes';
