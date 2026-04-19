import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seed() {
  console.log('🌱 Starting database seed...\n');

  // Create or get instructor user
  let instructor = await prisma.user.findFirst({
    where: { role: 'instructor' }
  });

  if (!instructor) {
    const hashedPassword = await bcrypt.hash('instructor123', 10);
    instructor = await prisma.user.create({
      data: {
        email: 'instructor@cs.edu',
        password: hashedPassword,
        name: 'Dr. Smith',
        role: 'instructor',
        verified: true,
      },
    });
    console.log('✅ Created instructor: instructor@cs.edu / instructor123');
  } else {
    console.log('ℹ️  Using existing instructor');
  }

  // Computer Science Courses
  const courses = [
    {
      title: 'Introduction to Computer Science',
      description: 'Fundamental concepts of computing including algorithms, data structures, programming basics, and computational thinking. Perfect for beginners with no prior experience.',
      category: 'Computer Science',
      difficulty: 'beginner',
      price: 0,
      published: true,
    },
    {
      title: 'Data Structures and Algorithms',
      description: 'Master essential data structures (arrays, linked lists, trees, graphs) and algorithms (sorting, searching, dynamic programming). Includes practical coding exercises in Python.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 49.99,
      published: true,
    },
    {
      title: 'Object-Oriented Programming in Java',
      description: 'Learn OOP principles: encapsulation, inheritance, polymorphism, and abstraction. Build real-world applications using Java and industry best practices.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 39.99,
      published: true,
    },
    {
      title: 'Database Management Systems',
      description: 'Comprehensive coverage of relational databases, SQL, normalization, indexing, transactions, and NoSQL databases. Includes MySQL and MongoDB practical labs.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 44.99,
      published: true,
    },
    {
      title: 'Web Development Fundamentals',
      description: 'Full-stack web development with HTML, CSS, JavaScript, React, Node.js, and Express. Build responsive websites and RESTful APIs from scratch.',
      category: 'Computer Science',
      difficulty: 'beginner',
      price: 34.99,
      published: true,
    },
    {
      title: 'Operating Systems Concepts',
      description: 'Deep dive into OS architecture: processes, threads, memory management, file systems, and virtualization. Includes Linux system programming examples.',
      category: 'Computer Science',
      difficulty: 'advanced',
      price: 54.99,
      published: true,
    },
    {
      title: 'Computer Networks',
      description: 'Network protocols, OSI model, TCP/IP, routing, switching, and network security. Wireshark labs and network simulation exercises included.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 49.99,
      published: true,
    },
    {
      title: 'Artificial Intelligence Basics',
      description: 'Introduction to AI concepts: search algorithms, knowledge representation, machine learning basics, neural networks, and AI ethics. Python-based practical projects.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 59.99,
      published: true,
    },
    {
      title: 'Software Engineering Principles',
      description: 'Software development lifecycle, Agile methodology, version control with Git, testing strategies, CI/CD pipelines, and software design patterns.',
      category: 'Computer Science',
      difficulty: 'intermediate',
      price: 39.99,
      published: true,
    },
    {
      title: 'Cybersecurity Fundamentals',
      description: 'Network security, cryptography, ethical hacking, penetration testing, and security best practices. Prepare for CompTIA Security+ certification.',
      category: 'Computer Science',
      difficulty: 'advanced',
      price: 64.99,
      published: true,
    },
  ];

  console.log('📚 Creating Computer Science courses...\n');

  for (const course of courses) {
    const existing = await prisma.course.findFirst({
      where: { title: course.title }
    });

    if (!existing) {
      await prisma.course.create({
        data: {
          ...course,
          instructorId: instructor.id,
        },
      });
      console.log(`✅ Created: ${course.title}`);
    } else {
      console.log(`ℹ️  Already exists: ${course.title}`);
    }
  }

  // Create sample quizzes for first course
  const firstCourse = await prisma.course.findFirst({
    where: { title: 'Introduction to Computer Science' }
  });

  if (firstCourse) {
    const existingQuiz = await prisma.quiz.findFirst({
      where: { courseId: firstCourse.id }
    });

    if (!existingQuiz) {
      await prisma.quiz.create({
        data: {
          title: 'CS Fundamentals Quiz',
          description: 'Test your understanding of basic computer science concepts',
          timeLimit: 30,
          passingScore: 70,
          courseId: firstCourse.id,
          questions: {
            create: [
              {
                text: 'What does CPU stand for?',
                type: 'multiple_choice',
                options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Processor Unit', 'Central Process Unit'],
                correctAnswer: 0,
                points: 10,
              },
              {
                text: 'Which data structure uses LIFO (Last In First Out)?',
                type: 'multiple_choice',
                options: ['Queue', 'Stack', 'Array', 'Linked List'],
                correctAnswer: 1,
                points: 10,
              },
              {
                text: 'Binary number 1010 equals what in decimal?',
                type: 'multiple_choice',
                options: ['8', '9', '10', '12'],
                correctAnswer: 2,
                points: 10,
              },
            ],
          },
        },
      });
      console.log('\n✅ Created sample quiz for Introduction to CS');
    }
  }

  console.log('\n🎉 Seeding completed successfully!');
  console.log('\n📋 Summary:');
  console.log(`   • Instructor: instructor@cs.edu / instructor123`);
  console.log(`   • ${courses.length} Computer Science courses created`);
  console.log(`   • 1 Sample quiz added`);
  console.log('\n🚀 You can now browse courses at: http://localhost:3000/courses');
}

seed()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
