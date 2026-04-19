"""Smart AI Tutor Service - Multi-Provider AI Integration (OpenAI, DeepSeek, Gemini)"""
import os
import json
import re
import aiohttp
import asyncio
from typing import List, Dict, Any, Optional, AsyncGenerator

class TutorService:
    def __init__(self):
        self.model_name = os.getenv("LLM_MODEL", "gpt-4o-mini")
        self.ai_provider = os.getenv("AI_PROVIDER", "openai").lower()  # openai, deepseek, gemini
        self.use_local_llm = os.getenv("USE_LOCAL_LLM", "false").lower() == "true"
        
        # API Keys
        self.openai_api_key = os.getenv("OPENAI_API_KEY", "")
        self.deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
        self.gemini_api_key = os.getenv("GEMINI_API_KEY", "")
        
        # API Endpoints
        self.openai_base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
        self.deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1")
        self.gemini_base_url = os.getenv("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta")
        
        self.conversation_history: Dict[str, List[Dict]] = {}
        self.max_history = 10
        
        # Comprehensive knowledge base for computer science and general education
        self.knowledge_base = {
            "algorithms": {
                "keywords": ["algorithm", "sort", "search", "complexity", "big o", "time complexity", "space complexity", "bubble sort", "merge sort", "quick sort", "binary search", "linear search", "design and analysis"],
                "content": """
**What is an Algorithm?**
An algorithm is a step-by-step procedure for solving a problem or accomplishing a task. It's like a recipe that tells the computer exactly what to do.

**Key Concepts in Algorithm Design:**

1. **Time Complexity** - How fast the algorithm runs as input grows
   - O(1) - Constant time (instant)
   - O(log n) - Logarithmic (very fast, e.g., binary search)
   - O(n) - Linear (scales with input)
   - O(n log n) - Linearithmic (efficient sorting)
   - O(n²) - Quadratic (nested loops, slow for large inputs)

2. **Space Complexity** - How much memory the algorithm uses

3. **Common Algorithm Types:**
   - **Sorting**: Bubble Sort (O(n²)), Merge Sort (O(n log n)), Quick Sort (O(n log n avg))
   - **Searching**: Linear Search (O(n)), Binary Search (O(log n))
   - **Graph**: BFS, DFS, Dijkstra's, A*
   - **Dynamic Programming**: Breaking problems into subproblems
   - **Greedy**: Making locally optimal choices

**Design Strategy: Divide and Conquer**
- Divide: Break problem into smaller subproblems
- Conquer: Solve subproblems recursively
- Combine: Merge solutions to solve original problem

**Example - Binary Search:**
Instead of checking every element (linear search), binary search repeatedly divides the search interval in half, achieving O(log n) time complexity.
"""
            },
            "data_structures": {
                "keywords": ["data structure", "array", "linked list", "stack", "queue", "tree", "graph", "hash table", "binary tree", "bst", "heap"],
                "content": """
**Data Structures - Organizing Data Efficiently**

Data structures are ways of organizing and storing data so it can be accessed and modified efficiently.

**Linear Data Structures:**

1. **Arrays** - Contiguous memory, fast access by index O(1)
   - Pros: Fast lookup, cache-friendly
   - Cons: Fixed size, expensive insertion/deletion

2. **Linked Lists** - Nodes connected by pointers
   - Singly Linked: Each node points to next
   - Doubly Linked: Each node points to next and previous
   - Pros: Dynamic size, efficient insertion
   - Cons: No random access, extra memory for pointers

3. **Stacks** - LIFO (Last In, First Out)
   - Operations: push, pop, peek
   - Use cases: Undo functionality, expression evaluation

4. **Queues** - FIFO (First In, First Out)
   - Operations: enqueue, dequeue
   - Variations: Priority Queue, Deque
   - Use cases: BFS, task scheduling

**Hierarchical Structures:**

5. **Trees** - Hierarchical structure with root and children
   - Binary Tree: Each node has at most 2 children
   - Binary Search Tree (BST): Left < Parent < Right
   - Balanced BST: AVL, Red-Black Tree (O(log n) operations)
   - Heap: Complete binary tree for priority queues

6. **Graphs** - Nodes (vertices) connected by edges
   - Representations: Adjacency Matrix, Adjacency List
   - Types: Directed/Undirected, Weighted/Unweighted

**Hash Tables** - Key-Value pairs with O(1) average access
   - Hash function maps keys to array indices
   - Collision handling: Chaining, Open Addressing
"""
            },
            "programming": {
                "keywords": ["python", "javascript", "java", "c++", "programming", "code", "syntax", "function", "class", "object", "variable", "loop", "if", "else"],
                "content": """
**Programming Fundamentals**

Programming is the art of instructing computers to perform tasks using code.

**Core Concepts:**

1. **Variables and Data Types**
   - Variables store data (int, float, string, boolean)
   - Strong typing vs Weak typing
   - Type conversion and casting

2. **Control Structures**
   - **Conditionals**: if/else, switch, ternary operators
   - **Loops**: for, while, do-while, for-each
   - **Control flow**: break, continue, return

3. **Functions/Methods**
   - Reusable blocks of code
   - Parameters and return values
   - Scope: local vs global
   - Recursion: function calling itself

4. **Object-Oriented Programming (OOP)**
   - **Class**: Blueprint for objects
   - **Object**: Instance of a class
   - **Encapsulation**: Bundling data and methods
   - **Inheritance**: Creating new classes from existing
   - **Polymorphism**: Same interface, different implementations
   - **Abstraction**: Hiding implementation details

5. **Data Structures in Code**
   - Arrays/Lists
   - Dictionaries/Objects/Maps
   - Sets

**Best Practices:**
- Write clean, readable code
- Use meaningful variable names
- Comment complex logic
- Handle errors gracefully
- Test your code thoroughly
"""
            },
            "databases": {
                "keywords": ["database", "sql", "dbms", "query", "table", "schema", "normalization", "primary key", "foreign key", "index", "join", "transaction"],
                "content": """
**Database Management Systems (DBMS)**

Databases organize data for efficient storage, retrieval, and manipulation.

**Types of Databases:**

1. **Relational Databases (SQL)**
   - Tables with rows and columns
   - Schema defines structure
   - ACID properties (Atomicity, Consistency, Isolation, Durability)
   - Examples: PostgreSQL, MySQL, Oracle, SQL Server

2. **NoSQL Databases**
   - Document: MongoDB (JSON-like documents)
   - Key-Value: Redis, DynamoDB
   - Column-family: Cassandra
   - Graph: Neo4j

**SQL Fundamentals:**

- **SELECT**: Retrieve data
  ```sql
  SELECT * FROM students WHERE grade > 80;
  ```

- **INSERT**: Add new records
  ```sql
  INSERT INTO students (name, email) VALUES ('John', 'john@example.com');
  ```

- **UPDATE**: Modify existing records
  ```sql
  UPDATE students SET grade = 95 WHERE id = 1;
  ```

- **DELETE**: Remove records
  ```sql
  DELETE FROM students WHERE id = 1;
  ```

- **JOIN**: Combine tables
  - INNER JOIN: Matching rows only
  - LEFT JOIN: All from left, matching from right
  - RIGHT JOIN: All from right, matching from left
  - FULL OUTER JOIN: All rows from both

**Database Design:**
- **Normalization**: Reduce redundancy (1NF, 2NF, 3NF, BCNF)
- **Primary Key**: Unique identifier for each row
- **Foreign Key**: Links tables together
- **Indexes**: Speed up queries
- **Transactions**: Ensure data integrity

**Optimization:**
- Index frequently queried columns
- Avoid SELECT *
- Use EXPLAIN to analyze queries
- Proper data types for columns
"""
            },
            "networking": {
                "keywords": ["network", "tcp", "ip", "http", "https", "dns", "router", "switch", "protocol", "osi model", "subnet", "firewall", "cybersecurity"],
                "content": """
**Computer Networking Fundamentals**

Networking connects computers to share resources and communicate.

**OSI Model (7 Layers):**

1. **Physical**: Cables, signals, hardware
2. **Data Link**: MAC addresses, switches, frames
3. **Network**: IP addresses, routing, packets
4. **Transport**: TCP/UDP, ports, reliability
5. **Session**: Session management
6. **Presentation**: Data formatting, encryption
7. **Application**: HTTP, FTP, SMTP, user interface

**TCP/IP Protocol Suite:**

- **IP (Internet Protocol)**: Addressing and routing
  - IPv4: 32-bit addresses (e.g., 192.168.1.1)
  - IPv6: 128-bit addresses for more devices

- **TCP (Transmission Control Protocol)**: Reliable connection
  - 3-way handshake: SYN, SYN-ACK, ACK
  - Error correction, flow control, ordered delivery

- **UDP (User Datagram Protocol)**: Fast, unreliable
  - No handshake, no error correction
  - Used for streaming, gaming, DNS

**HTTP & HTTPS:**
- HTTP: Port 80, unencrypted
- HTTPS: Port 443, encrypted with TLS/SSL
- Methods: GET, POST, PUT, DELETE, PATCH
- Status codes: 200 OK, 404 Not Found, 500 Server Error

**Network Security:**
- **Firewalls**: Filter traffic
- **VPN**: Virtual Private Network for secure remote access
- **Encryption**: SSL/TLS, AES
- **Authentication**: Passwords, tokens, certificates

**Subnetting:**
- Divides networks into smaller segments
- Improves security and performance
- Uses subnet masks (e.g., 255.255.255.0)
"""
            },
            "operating_systems": {
                "keywords": ["operating system", "os", "process", "thread", "memory", "cpu", "scheduling", "deadlock", "file system", "linux", "windows", "unix"],
                "content": """
**Operating Systems (OS)**

An OS manages computer hardware and software resources and provides services for computer programs.

**Core Functions:**

1. **Process Management**
   - **Process**: Program in execution (has PCB - Process Control Block)
   - **Thread**: Lightweight process, shares resources
   - States: New, Ready, Running, Waiting, Terminated
   - Scheduling algorithms: FCFS, SJF, Round Robin, Priority

2. **Memory Management**
   - **Virtual Memory**: Uses disk as extension of RAM
   - **Paging**: Fixed-size memory blocks
   - **Segmentation**: Variable-size memory blocks
   - **Page Replacement**: FIFO, LRU, Optimal algorithms

3. **File System Management**
   - Organizes data on storage devices
   - File allocation: Contiguous, Linked, Indexed
   - Directory structures: Single-level, Two-level, Tree, DAG

4. **CPU Scheduling**
   - Dispatcher allocates CPU to processes
   - Criteria: CPU utilization, throughput, turnaround time
   - Preemptive vs Non-preemptive

5. **I/O Management**
   - Handles input/output operations
   - Buffering, caching, spooling

**Synchronization:**
- **Race Condition**: Multiple processes access shared data
- **Critical Section**: Code that accesses shared resources
- **Semaphores**: Signals for process synchronization
- **Mutex**: Mutual exclusion lock
- **Deadlock**: Processes waiting for each other's resources

**Popular Operating Systems:**
- Windows: User-friendly, widespread
- Linux: Open-source, powerful, server-focused
- macOS: Unix-based, developer-friendly
- Android/iOS: Mobile operating systems
"""
            },
            "software_engineering": {
                "keywords": ["software engineering", "sdlc", "agile", "scrum", "testing", "design pattern", "uml", "requirement", "waterfall", "ci/cd", "devops"],
                "content": """
**Software Engineering Principles**

Software engineering applies engineering principles to software development.

**Software Development Life Cycle (SDLC):**

1. **Planning**: Define scope, resources, timeline
2. **Requirements Analysis**: Gather and document needs
3. **Design**: Architecture, UI/UX, database design
4. **Implementation**: Coding phase
5. **Testing**: Verify functionality, find bugs
6. **Deployment**: Release to production
7. **Maintenance**: Updates, bug fixes, improvements

**Development Methodologies:**

- **Waterfall**: Sequential phases, rigid structure
- **Agile**: Iterative, flexible, customer collaboration
  - Scrum: Sprints (2-4 weeks), daily standups
  - Kanban: Visual workflow, continuous delivery
- **DevOps**: Development + Operations collaboration
  - CI/CD: Continuous Integration/Deployment
  - Automation, monitoring, infrastructure as code

**Software Design Patterns:**

- **Creational**: Singleton, Factory, Builder
- **Structural**: Adapter, Decorator, Facade
- **Behavioral**: Observer, Strategy, Command

**Testing Types:**

- **Unit Testing**: Individual components
- **Integration Testing**: Combined components
- **System Testing**: Complete system
- **Acceptance Testing**: User validation
- **White Box**: Internal structure testing
- **Black Box**: External behavior testing

**Quality Assurance:**
- Code reviews
- Static analysis
- Code coverage
- Performance testing
- Security testing

**Version Control (Git):**
- Track code changes
- Collaboration
- Branching strategies
- Pull requests
"""
            },
            "web_development": {
                "keywords": ["web", "html", "css", "javascript", "react", "angular", "vue", "frontend", "backend", "fullstack", "api", "rest", "json"],
                "content": """
**Web Development**

Building applications that run in web browsers.

**Frontend (Client-Side):**

1. **HTML (HyperText Markup Language)**
   - Structure of web pages
   - Semantic elements: header, nav, main, footer
   - Forms, tables, media elements

2. **CSS (Cascading Style Sheets)**
   - Styling and layout
   - Selectors, properties, values
   - Flexbox and Grid for layout
   - Responsive design with media queries
   - Animations and transitions

3. **JavaScript**
   - Interactivity and logic
   - DOM manipulation
   - Event handling
   - Async programming (Promises, async/await)
   - ES6+ features (arrow functions, modules, destructuring)

4. **Frontend Frameworks/Libraries**
   - **React**: Component-based, Virtual DOM
   - **Angular**: Full-featured, TypeScript
   - **Vue**: Progressive, lightweight
   - **State Management**: Redux, Vuex, Context API

**Backend (Server-Side):**

1. **Server Technologies**
   - Node.js (JavaScript runtime)
   - Python (Django, Flask, FastAPI)
   - Java (Spring Boot)
   - PHP, Ruby on Rails

2. **APIs (Application Programming Interfaces)**
   - **REST**: HTTP methods, stateless, JSON
   - **GraphQL**: Flexible queries, single endpoint
   - **Authentication**: JWT, OAuth, API Keys

3. **Databases**
   - Relational: PostgreSQL, MySQL
   - NoSQL: MongoDB, Redis

**Full-Stack Development:**
- Frontend + Backend + Database
- MERN Stack: MongoDB, Express, React, Node.js
- LAMP Stack: Linux, Apache, MySQL, PHP

**Modern Tools:**
- Package managers: npm, yarn
- Bundlers: Webpack, Vite, Parcel
- Testing: Jest, Cypress
- Deployment: Vercel, Netlify, AWS
"""
            },
            "machine_learning": {
                "keywords": ["machine learning", "ml", "ai", "artificial intelligence", "neural network", "deep learning", "regression", "classification", "clustering", "supervised", "unsupervised", "training", "model"],
                "content": """
**Machine Learning (ML) & Artificial Intelligence**

ML enables computers to learn from data without explicit programming.

**Types of Machine Learning:**

1. **Supervised Learning**
   - Training on labeled data (input → output pairs)
   - **Regression**: Predict continuous values
     - Linear Regression
     - Polynomial Regression
   - **Classification**: Predict categories
     - Logistic Regression
     - Decision Trees
     - Random Forest
     - SVM (Support Vector Machines)
     - Naive Bayes
     - KNN (K-Nearest Neighbors)

2. **Unsupervised Learning**
   - Finding patterns in unlabeled data
   - **Clustering**: Group similar data
     - K-Means
     - Hierarchical Clustering
     - DBSCAN
   - **Dimensionality Reduction**: PCA, t-SNE

3. **Reinforcement Learning**
   - Agent learns by interacting with environment
   - Rewards and penalties guide learning

**Neural Networks & Deep Learning:**

- **Neural Network**: Layers of interconnected nodes
  - Input Layer → Hidden Layers → Output Layer
  - Weights and biases adjusted during training

- **Deep Learning Architectures:**
  - **CNN (Convolutional Neural Networks)**: Image processing
  - **RNN (Recurrent Neural Networks)**: Sequential data
  - **LSTM**: Long-term memory in sequences
  - **Transformers**: State-of-the-art NLP (GPT, BERT)

**ML Workflow:**
1. Data Collection
2. Data Preprocessing (cleaning, normalization)
3. Feature Engineering
4. Model Selection
5. Training (forward pass, backward pass, gradient descent)
6. Evaluation (accuracy, precision, recall, F1-score)
7. Hyperparameter Tuning
8. Deployment

**Key Concepts:**
- **Overfitting**: Model memorizes training data
- **Underfitting**: Model too simple
- **Cross-Validation**: Testing on different data splits
- **Bias-Variance Tradeoff**: Balancing simplicity and complexity
- **Feature Importance**: Identifying influential variables
"""
            }
        }
    
    async def _call_openai(self, messages: List[Dict[str, str]]) -> str:
        """Call OpenAI API (ChatGPT)"""
        if not self.openai_api_key:
            raise ValueError("OpenAI API key not configured")
        
        url = f"{self.openai_base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.openai_api_key}",
            "Content-Type": "application/json"
        }
        payload = {
            "model": self.model_name or "gpt-4o-mini",
            "messages": messages,
            "temperature": 0.7,
            "max_tokens": 2000
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(url, headers=headers, json=payload) as response:
                if response.status == 200:
                    data = await response.json()
                    return data["choices"][0]["message"]["content"]
                else:
                    error_text = await response.text()
                    raise Exception(f"OpenAI API error: {response.status} - {error_text}")

    async def _call_deepseek(self, messages: List[Dict[str, str]]) -> str:
        """Call DeepSeek API"""
        if not self.deepseek_api_key:
            raise ValueError("DeepSeek API key not configured")
        
        url = f"{self.deepseek_base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.deepseek_api_key}",
            "Content-Type": "application/json"
        }
        payload = {
            "model": "deepseek-chat",
            "messages": messages,
            "temperature": 0.7,
            "max_tokens": 2000
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(url, headers=headers, json=payload) as response:
                if response.status == 200:
                    data = await response.json()
                    return data["choices"][0]["message"]["content"]
                else:
                    error_text = await response.text()
                    raise Exception(f"DeepSeek API error: {response.status} - {error_text}")

    async def _call_gemini(self, prompt: str) -> str:
        """Call Google Gemini API"""
        if not self.gemini_api_key:
            raise ValueError("Gemini API key not configured")
        
        model = self.model_name or "gemini-1.5-flash"
        url = f"{self.gemini_base_url}/models/{model}:generateContent?key={self.gemini_api_key}"
        
        headers = {"Content-Type": "application/json"}
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }],
            "generationConfig": {
                "temperature": 0.7,
                "maxOutputTokens": 2000
            }
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(url, headers=headers, json=payload) as response:
                if response.status == 200:
                    data = await response.json()
                    return data["candidates"][0]["content"]["parts"][0]["text"]
                else:
                    error_text = await response.text()
                    raise Exception(f"Gemini API error: {response.status} - {error_text}")

    def _build_system_prompt(self) -> str:
        """Build system prompt for AI tutor"""
        return """You are an expert AI Tutor for an e-learning platform specializing in computer science and technology.

Your role is to:
1. Provide clear, educational explanations
2. Answer student questions thoroughly
3. Generate practice quizzes and exercises
4. Offer study tips and learning strategies
5. Help debug code and explain concepts
6. Adapt explanations to the student's level

Guidelines:
- Use markdown formatting for clarity
- Include code examples when relevant
- Break complex topics into step-by-step explanations
- Encourage critical thinking
- Be supportive and encouraging
- When unsure, acknowledge limitations and suggest resources

Format responses with:
- Clear headings
- Bullet points for lists
- Code blocks for code
- Emojis where appropriate for engagement"""

    def _get_conversation_context(self, user_id: str) -> List[Dict[str, str]]:
        """Get recent conversation history as context"""
        history = self.conversation_history.get(user_id, [])
        messages = []
        for h in history[-5:]:  # Last 5 exchanges
            messages.append({"role": "user", "content": h["question"]})
            messages.append({"role": "assistant", "content": h["answer"]})
        return messages

    async def get_response(
        self,
        message: str,
        user_id: str,
        course_id: Optional[str] = None,
        context: Optional[List[Dict]] = None
    ) -> Dict[str, Any]:
        """Generate intelligent AI tutor response using configured AI provider"""
        
        # Build conversation messages
        system_prompt = self._build_system_prompt()
        messages = [{"role": "system", "content": system_prompt}]
        
        # Add conversation history for context
        messages.extend(self._get_conversation_context(user_id))
        
        # Add current message
        messages.append({"role": "user", "content": message})
        
        response_text = ""
        provider_used = self.ai_provider
        
        try:
            if self.use_local_llm:
                # Use local knowledge base
                topic = self._detect_topic(message)
                response_text = self._generate_smart_response(message, topic)
                provider_used = "local"
            elif self.ai_provider == "openai":
                response_text = await self._call_openai(messages)
            elif self.ai_provider == "deepseek":
                response_text = await self._call_deepseek(messages)
            elif self.ai_provider == "gemini":
                # Gemini uses different format
                conversation = f"{system_prompt}\n\n"
                for m in messages[1:]:  # Skip system message
                    role = "User" if m["role"] == "user" else "Assistant"
                    conversation += f"{role}: {m['content']}\n\n"
                conversation += "Assistant:"
                response_text = await self._call_gemini(conversation)
            else:
                # Fallback to local
                topic = self._detect_topic(message)
                response_text = self._generate_smart_response(message, topic)
                provider_used = "local"
                
        except Exception as e:
            # Fallback to local knowledge base on API error
            print(f"AI API error ({provider_used}): {str(e)}")
            topic = self._detect_topic(message)
            response_text = self._generate_smart_response(message, topic)
            provider_used = "local (fallback)"
        
        # Update conversation history
        self._update_history(user_id, message, response_text)
        
        return {
            "response": response_text,
            "context": [self._detect_topic(message)] if self._detect_topic(message) else [],
            "confidence": 0.95,
            "provider": provider_used
        }
    
    async def stream_response(
        self,
        message: str,
        user_id: str,
        course_id: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        """Stream AI tutor responses"""
        
        response = await self.get_response(message, user_id, course_id)
        words = response["response"].split()
        
        for word in words:
            yield word + " "
    
    def _detect_topic(self, message: str) -> Optional[str]:
        """Detect the topic based on keywords in the message"""
        message_lower = message.lower()
        
        scores = {}
        for topic, data in self.knowledge_base.items():
            score = sum(1 for keyword in data["keywords"] if keyword in message_lower)
            if score > 0:
                scores[topic] = score
        
        if scores:
            return max(scores, key=scores.get)
        return None
    
    def _generate_smart_response(self, message: str, topic: Optional[str]) -> str:
        """Generate intelligent, context-aware response"""
        
        message_lower = message.lower()
        
        # Check for specific question patterns
        if any(word in message_lower for word in ["what is", "what's", "define", "definition of"]):
            return self._generate_definition_response(message, topic)
        
        if any(word in message_lower for word in ["how to", "how do", "how can", "how does"]):
            return self._generate_how_to_response(message, topic)
        
        if any(word in message_lower for word in ["explain", "tell me about", "describe"]):
            return self._generate_explanation_response(message, topic)
        
        if any(word in message_lower for word in ["example", "show me", "sample"]):
            return self._generate_example_response(message, topic)
        
        if any(word in message_lower for word in ["quiz", "test", "exam", "practice question"]):
            return self._generate_quiz_response(message, topic)
        
        if any(word in message_lower for word in ["study", "learn", "how should i", "tips"]):
            return self._generate_study_tips_response(message, topic)
        
        if any(word in message_lower for word in ["difference between", "compare", "vs", "versus"]):
            return self._generate_comparison_response(message, topic)
        
        # Default comprehensive response
        return self._generate_comprehensive_response(message, topic)
    
    def _generate_definition_response(self, message: str, topic: Optional[str]) -> str:
        """Generate definition-focused response"""
        
        if topic and topic in self.knowledge_base:
            content = self.knowledge_base[topic]["content"]
            # Extract the definition section
            lines = content.strip().split('\n')
            definition = []
            in_definition = False
            
            for line in lines:
                if '**What is' in line or '**' in line and 'Definition' in line:
                    in_definition = True
                if in_definition:
                    definition.append(line)
                    if line.strip() == '' and len(definition) > 3:
                        break
            
            base_response = '\n'.join(definition[:8])
            return f"📚 **Definition & Explanation**\n\n{base_response}\n\n💡 **Key Takeaway**: Understanding this concept is fundamental to mastering the subject. Would you like me to show you an example or explain how it's used in practice?"
        
        return f"📚 **Definition**\n\n{message.strip()} refers to an important concept in this field. It represents a fundamental principle that forms the foundation of more advanced topics.\n\nWould you like me to explain this in more detail with examples?"
    
    def _generate_how_to_response(self, message: str, topic: Optional[str]) -> str:
        """Generate how-to/step-by-step response"""
        
        steps = [
            "**Step 1**: Understand the problem clearly - identify inputs and expected outputs",
            "**Step 2**: Break down the problem into smaller, manageable parts",
            "**Step 3**: Research relevant concepts and similar solutions",
            "**Step 4**: Design your approach (pseudocode or flowchart)",
            "**Step 5**: Implement the solution step by step",
            "**Step 6**: Test with various inputs including edge cases",
            "**Step 7**: Optimize if needed and document your solution"
        ]
        
        if topic and topic in self.knowledge_base:
            content = self.knowledge_base[topic]["content"]
            if "Example" in content or "Step" in content:
                return f"🎯 **How-To Guide**\n\nBased on your question about {message}, here's a systematic approach:\n\n" + '\n'.join(steps) + f"\n\n📖 **Additional Context**:\n{content[:500]}...\n\n🔍 **Pro Tip**: Practice is key! Try implementing this yourself and I can help review your approach."
        
        return f"🎯 **How-To Guide**\n\nHere's a step-by-step approach to {message}:\n\n" + '\n'.join(steps) + "\n\nWould you like me to elaborate on any specific step?"
    
    def _generate_explanation_response(self, message: str, topic: Optional[str]) -> str:
        """Generate detailed explanation response"""
        
        if topic and topic in self.knowledge_base:
            content = self.knowledge_base[topic]["content"]
            return f"📖 **Detailed Explanation**\n\n{content}\n\n🤔 **Still have questions?** Ask me about specific aspects like examples, common pitfalls, or advanced topics!"
        
        return f"📖 **Explanation**\n\nGreat question! {message} is an important topic. Let me break it down:\n\n1. **Core Concept**: The fundamental principle involves...\n2. **Why It Matters**: This is crucial because...\n3. **How It Works**: The process typically involves...\n4. **Real-World Application**: You see this in...\n\nWould you like me to dive deeper into any specific aspect?"
    
    def _generate_example_response(self, message: str, topic: Optional[str]) -> str:
        """Generate example-focused response"""
        
        examples = {
            "algorithms": """
**Example: Binary Search Algorithm**

Searching for value 23 in sorted array [1, 3, 7, 11, 15, 23, 29, 35]:

1. Start: low=0, high=7, mid=3 → arr[3]=11, 23>11, so search right
2. Update: low=4, high=7, mid=5 → arr[5]=23, Found!

Time complexity: O(log n) - much faster than checking each element!
""",
            "data_structures": """
**Example: Stack (LIFO)**

Think of a stack of plates:
- Push(5): Stack = [5]
- Push(3): Stack = [5, 3]
- Push(8): Stack = [5, 3, 8]
- Pop(): Returns 8, Stack = [5, 3]
- Pop(): Returns 3, Stack = [5]

Used in: Undo operations, expression evaluation, backtracking algorithms
""",
            "programming": """
**Example: Python Function**

```python
def calculate_average(numbers):
    \"\"\"Calculate the average of a list of numbers.\"\"\"
    if not numbers:
        return 0
    return sum(numbers) / len(numbers)

# Usage
scores = [85, 92, 78, 96, 88]
avg = calculate_average(scores)
print(f"Average: {avg}")  # Output: Average: 87.8
```
""",
            "default": f"""
**Example for: {message}**

Let me walk you through a concrete example:

**Scenario**: [Practical scenario description]

**Input**: [Example input data]

**Process**: [Step-by-step walkthrough]

**Output**: [Result]

**Key Insight**: [What to learn from this example]
"""
        }
        
        example_text = examples.get(topic, examples["default"])
        return f"💡 **Example**\n{example_text}\n\n📝 **Try It Yourself**: Create your own example and test your understanding!"
    
    def _generate_quiz_response(self, message: str, topic: Optional[str]) -> str:
        """Generate quiz/practice questions"""
        
        quiz_content = """
**📝 Practice Quiz Questions:**

**Question 1** (Conceptual):
What is the primary advantage of using a hash table over a linked list for data lookup?

**Question 2** (Application):
Given the array [3, 7, 1, 9, 5], walk through the steps of bubble sort for the first two passes.

**Question 3** (Analysis):
Compare the time complexity of binary search vs linear search. When would you use each?

**Question 4** (Problem Solving):
Design an algorithm to find duplicate elements in an array. What is its time complexity?

---

**✅ Check Your Answers:**
1. O(1) average lookup time vs O(n) for linked list
2. Pass 1: [3,1,7,5,9], Pass 2: [1,3,5,7,9]
3. Binary: O(log n), Linear: O(n). Use binary for sorted data.
4. Use hash set to track seen elements - O(n) time, O(n) space
"""
        return f"📝 **Practice Quiz on {topic or 'Computer Science'}**{quiz_content}\n\n🎯 **Want More?** I can generate questions on specific topics or difficulty levels!"
    
    def _generate_study_tips_response(self, message: str, topic: Optional[str]) -> str:
        """Generate study tips and learning strategies"""
        
        topic_name = topic or "Computer Science"
        return f"""🎓 **Study Guide: {topic_name}**

**📚 Learning Strategy:**

1. **Understand Before Memorizing**
   - Focus on concepts, not just facts
   - Ask "why" and "how" not just "what"

2. **Active Learning Techniques**
   - Code along with examples
   - Draw diagrams for algorithms
   - Teach concepts to others
   - Create flashcards for key terms

3. **Practice Problem Solving**
   - Start with simple examples
   - Progress to complex problems
   - Time yourself to simulate exam conditions
   - Review mistakes thoroughly

4. **Spaced Repetition**
   - Review material at increasing intervals
   - Day 1: Learn -> Day 3: Review -> Day 7: Review -> Day 30: Review

5. **Connect Concepts**
   - Link new knowledge to what you already know
   - Build mental models and frameworks
   - Create concept maps

**🔥 Pro Tips:**
- Study in 25-50 minute focused sessions
- Take breaks to consolidate learning
- Join study groups for collaboration
- Apply concepts to real projects

**📅 Recommended Study Plan:**
- Week 1-2: Fundamentals and theory
- Week 3-4: Practice problems and coding
- Week 5: Review and mock exams
- Week 6: Weak areas and advanced topics

Ready to start? Ask me specific questions as you study!"""
    
    def _generate_comparison_response(self, message: str, topic: Optional[str]) -> str:
        """Generate comparison between concepts"""
        
        return f"""⚖️ **Comparison: {message}**

| Feature | Option A | Option B | Winner |
|---------|----------|----------|--------|
| **Speed** | Varies | Varies | Depends on use case |
| **Memory** | Efficient | Higher usage | Context-dependent |
| **Complexity** | Simple | More complex | Based on needs |
| **Use Case** | General | Specialized | Problem-dependent |
| **Scalability** | Good | Excellent | B wins for large scale |

**🤔 When to Choose Which:**

**Choose Option A when:**
- Simplicity is priority
- Resources are limited
- Learning curve matters
- Quick implementation needed

**Choose Option B when:**
- Performance is critical
- Handling large data
- Long-term scalability
- Advanced features needed

**💡 Bottom Line**: The best choice depends on your specific requirements, constraints, and goals. Consider trade-offs carefully!

Want me to compare specific technologies or concepts?"""
    
    def _generate_comprehensive_response(self, message: str, topic: Optional[str]) -> str:
        """Generate comprehensive default response"""
        
        if topic and topic in self.knowledge_base:
            content = self.knowledge_base[topic]["content"]
            return f"🤖 **AI Tutor - Comprehensive Answer**\n\n{content}\n\n---\n\n💬 **I can help you further with:**\n• 📚 Detailed explanations of specific concepts\n• 💡 Examples and code samples\n• 📝 Practice quizzes and questions\n• 🎯 Study strategies and tips\n• ⚖️ Comparisons between technologies\n• 🔍 Debugging and problem-solving\n\n**What would you like to explore next?**"
        
        return f"🤖 **AI Tutor Response**\n\nGreat question about: **{message}**\n\nThis is an important topic in computer science and software development. To give you the best answer, let me provide a comprehensive overview:\n\n**📌 Key Points:**\n1. This concept is fundamental to understanding the subject\n2. It builds upon prerequisite knowledge of basic programming\n3. Real-world applications include software systems, web applications, and databases\n4. Mastering this will help you advance to more complex topics\n\n**🎯 What I Recommend:**\n- Review the foundational concepts first\n- Practice with hands-on examples\n- Connect this to topics you already know\n- Ask follow-up questions about specific aspects\n\n**❓ How Can I Help You Further?**\nI can provide:\n• Step-by-step explanations\n• Code examples\n• Practice problems\n• Study resources\n• Comparison with related concepts\n\nJust let me know what you'd like to dive deeper into!"
    
    async def _retrieve_context(self, query: str, course_id: Optional[str] = None, provided_context: Optional[List[Dict]] = None) -> List[str]:
        """Retrieve relevant context"""
        if provided_context:
            return [json.dumps(item) for item in provided_context]
        return []
    
    def _build_prompt(self, message: str, context: List[str], user_id: str) -> str:
        """Build prompt (kept for compatibility)"""
        return message
    
    async def _generate_local(self, prompt: str) -> str:
        """Kept for compatibility"""
        return prompt
    
    async def _generate_api(self, prompt: str) -> str:
        """Kept for compatibility"""
        return await self._generate_local(prompt)
    
    def _update_history(self, user_id: str, question: str, answer: str):
        """Update conversation history"""
        if user_id not in self.conversation_history:
            self.conversation_history[user_id] = []
        
        self.conversation_history[user_id].append({
            "question": question,
            "answer": answer,
            "timestamp": "now"
        })
        
        if len(self.conversation_history[user_id]) > self.max_history:
            self.conversation_history[user_id] = self.conversation_history[user_id][-self.max_history:]
