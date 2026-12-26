create table if not exists schools(id serial primary key, code text unique not null, name text not null);
create table if not exists roles(id serial primary key, name text unique not null, permissions text[] not null);
create table if not exists users(id serial primary key, school_id int not null references schools, role_id int not null references roles,
 name text not null, email text unique not null, password_hash text not null, active boolean not null default true,
 failed_logins int not null default 0, locked_until timestamptz);
create table if not exists sessions(token_hash text primary key, user_id int not null references users on delete cascade, expires_at timestamptz not null);
create table if not exists academic_years(id serial primary key, school_id int not null references schools, name text not null, unique(school_id,name));
create table if not exists terms(id serial primary key, academic_year_id int not null references academic_years, number int not null, unique(academic_year_id,number));
create table if not exists classes(id serial primary key, school_id int not null references schools, code text not null, unique(school_id,code));
create table if not exists streams(id serial primary key, class_id int not null references classes, name text not null, unique(class_id,name));
create table if not exists sequences(school_id int references schools, key text, value int not null, primary key(school_id,key));
create table if not exists students(id serial primary key, school_id int not null references schools,
 admission_number text not null, student_number text not null, first_name text not null, last_name text not null,
 gender text, date_of_birth date, admission_date date not null, lin text unique, lin_status text not null default 'pending',
 class_id int references classes, status text not null default 'active', created_by int references users,
 created_at timestamptz not null default now(), unique(school_id,admission_number), unique(school_id,student_number));
create table if not exists curriculum_versions(id serial primary key, code text unique not null, name text not null, level text not null, status text not null default 'draft');
create table if not exists subjects(id serial primary key, code text unique not null, name text not null);
create table if not exists curriculum_subjects(id serial primary key, version_id int not null references curriculum_versions, subject_id int not null references subjects, class_code text not null, unique(version_id,subject_id,class_code));
create table if not exists learning_outcomes(id serial primary key, curriculum_subject_id int not null references curriculum_subjects, code text not null, description text not null, unique(curriculum_subject_id,code));
create table if not exists competencies(id serial primary key, version_id int not null references curriculum_versions, code text not null, name text not null, unique(version_id,code));
create table if not exists class_adoptions(class_id int references classes, academic_year_id int references academic_years, version_id int not null references curriculum_versions, primary key(class_id,academic_year_id));
alter table schools add column if not exists level text check(level in ('primary','secondary','both'));
alter table students add column if not exists user_id int unique references users;
create table if not exists guardians(id serial primary key, school_id int not null references schools, name text not null, phone text not null, user_id int unique references users, unique(school_id,phone,name));
create table if not exists student_guardians(student_id int references students, guardian_id int references guardians, relationship text, primary key(student_id,guardian_id));
create table if not exists student_photos(student_id int primary key references students, mime text not null, data bytea not null);
create table if not exists courses(id serial primary key, school_id int not null references schools, class_id int not null references classes, name text not null, year int not null, teacher_id int not null references users, ended_on date);
create table if not exists course_students(id serial primary key, course_id int not null references courses, student_id int not null references students, joined_on date not null default current_date, left_on date);
create unique index if not exists one_active_membership on course_students(course_id,student_id) where left_on is null;
alter table schools enable row level security;
alter table roles enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table academic_years enable row level security;
alter table terms enable row level security;
alter table classes enable row level security;
alter table streams enable row level security;
alter table sequences enable row level security;
alter table students enable row level security;
alter table curriculum_versions enable row level security;
alter table subjects enable row level security;
alter table curriculum_subjects enable row level security;
alter table learning_outcomes enable row level security;
alter table competencies enable row level security;
alter table class_adoptions enable row level security;
alter table guardians enable row level security;
alter table student_guardians enable row level security;
alter table student_photos enable row level security;
alter table courses enable row level security;
alter table course_students enable row level security;
create table if not exists attendance(course_id int references courses, student_id int references students, day date not null, status text not null check(status in ('present','absent','late','excused')), recorded_by int not null references users, primary key(course_id,student_id,day));
create table if not exists results(id serial primary key, course_id int not null references courses, student_id int not null references students, term int not null check(term between 1 and 3), title text not null, score numeric not null, max numeric not null, check(score>=0 and score<=max), published_at timestamptz, entered_by int not null references users, unique(course_id,student_id,term,title));
create table if not exists charges(id serial primary key, student_id int not null references students, description text not null, amount bigint not null check(amount>0), created_by int not null references users, created_at date not null default current_date, unique(student_id,description));
create table if not exists payments(id serial primary key, student_id int not null references students, amount bigint not null check(amount>0), method text not null check(method in ('Cash','Mobile Money','Bank')), reference text, status text not null default 'pending' check(status in ('pending','confirmed','rejected','reversed')), submitted_by int not null references users, decided_by int references users, created_at date not null default current_date);
create unique index if not exists payment_reference on payments(method,upper(reference)) where status in ('pending','confirmed') and reference<>'';
create table if not exists announcements(id serial primary key, school_id int not null references schools, body text not null, created_at date not null default current_date);
alter table attendance enable row level security;
alter table results enable row level security;
alter table charges enable row level security;
alter table payments enable row level security;
alter table announcements enable row level security;
