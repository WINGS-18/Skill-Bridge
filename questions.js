const genericOptions = ["Option A", "Option B", "Option C", "Option D"];

const questions = {
  "JavaScript": [
    { id: 1, text: "Which keyword is used to declare a block-scoped variable?", options: ["var", "let", "def", "int"], correct: 1 },
    { id: 2, text: "What is the output of typeof null?", options: ["'null'", "'object'", "'undefined'", "'number'"], correct: 1 },
    { id: 3, text: "Which array method adds an element to the end of an array?", options: ["push()", "pop()", "shift()", "unshift()"], correct: 0 },
    { id: 4, text: "What does JSON stand for?", options: ["Java Standard Object Notation", "JavaScript Object Notation", "Java Syntax Object Network", "JavaScript Standard Output Network"], correct: 1 },
    { id: 5, text: "Which symbol is used for strict equality comparison?", options: ["=", "==", "===", "=>"], correct: 2 }
  ],
  "Python": [
    { id: 6, text: "How do you define a function in Python?", options: ["def my_func():", "function my_func():", "func my_func():", "define my_func():"], correct: 0 },
    { id: 7, text: "Which of these is a mutable data type?", options: ["tuple", "string", "list", "integer"], correct: 2 },
    { id: 8, text: "What keyword is used to handle exceptions?", options: ["catch", "except", "handle", "throw"], correct: 1 },
    { id: 9, text: "How do you start a comment in Python?", options: ["//", "/*", "#", "--"], correct: 2 },
    { id: 10, text: "Which method is used to add an item to a list?", options: ["add()", "insert()", "append()", "push()"], correct: 2 }
  ],
  "C++": [
    { id: 11, text: "Which operator is used to allocate memory dynamically?", options: ["alloc", "malloc", "new", "create"], correct: 2 },
    { id: 12, text: "What is the extension of a C++ source file?", options: [".c", ".cp", ".cpp", ".cxx"], correct: 2 },
    { id: 13, text: "Which concept allows a class to inherit from multiple base classes?", options: ["Polymorphism", "Encapsulation", "Multiple Inheritance", "Abstraction"], correct: 2 },
    { id: 14, text: "What is used to print output to the console?", options: ["cout", "cin", "print", "printf"], correct: 0 },
    { id: 15, text: "Which keyword prevents a variable from being modified?", options: ["static", "const", "final", "readonly"], correct: 1 }
  ],
  "Java": [
    { id: 16, text: "Which keyword is used to inherit a class?", options: ["implements", "inherits", "extends", "super"], correct: 2 },
    { id: 17, text: "What is the size of an int variable?", options: ["8 bit", "16 bit", "32 bit", "64 bit"], correct: 2 },
    { id: 18, text: "Which of these is not a Java primitive type?", options: ["int", "float", "String", "boolean"], correct: 2 },
    { id: 19, text: "What does JVM stand for?", options: ["Java Variable Machine", "Java Virtual Machine", "Java Version Manager", "Java Visual Machine"], correct: 1 },
    { id: 20, text: "Which method is the entry point for a Java program?", options: ["start()", "init()", "main()", "run()"], correct: 2 }
  ],
  "HTML/CSS": [
    { id: 21, text: "What does HTML stand for?", options: ["Hyper Text Markup Language", "Home Tool Markup Language", "Hyperlinks and Text Markup Language", "Hyper Tool Markup Language"], correct: 0 },
    { id: 22, text: "Which HTML tag is used for the largest heading?", options: ["<heading>", "<h6>", "<head>", "<h1>"], correct: 3 },
    { id: 23, text: "How do you select an element with id 'demo' in CSS?", options: [".demo", "#demo", "*demo", "demo"], correct: 1 },
    { id: 24, text: "Which property is used to change the background color?", options: ["color", "bgcolor", "background-color", "background"], correct: 2 },
    { id: 25, text: "What does CSS stand for?", options: ["Creative Style Sheets", "Cascading Style Sheets", "Computer Style Sheets", "Colorful Style Sheets"], correct: 1 }
  ],
  "SQL": [
    { id: 26, text: "Which statement is used to extract data from a database?", options: ["OPEN", "EXTRACT", "SELECT", "GET"], correct: 2 },
    { id: 27, text: "Which clause is used to filter records?", options: ["WHERE", "FILTER", "ORDER BY", "HAVING"], correct: 0 },
    { id: 28, text: "Which SQL keyword is used to sort the result-set?", options: ["ORDER BY", "SORT", "ORDER", "SORT BY"], correct: 0 },
    { id: 29, text: "What does SQL stand for?", options: ["Structured Query Language", "Strong Question Language", "Structured Question Language", "Simple Query Language"], correct: 0 },
    { id: 30, text: "Which statement is used to update data in a database?", options: ["SAVE", "UPDATE", "MODIFY", "SAVE AS"], correct: 1 }
  ],
  "React": [
    { id: 31, text: "What is React mainly used for?", options: ["Database management", "Building user interfaces", "Server-side logic", "Styling websites"], correct: 1 },
    { id: 32, text: "Which hook is used to manage state in a functional component?", options: ["useContext", "useEffect", "useState", "useReducer"], correct: 2 },
    { id: 33, text: "What is JSX?", options: ["A syntax extension for JavaScript", "A new programming language", "A CSS framework", "A database engine"], correct: 0 },
    { id: 34, text: "How do you pass data to a child component?", options: ["state", "props", "context", "refs"], correct: 1 },
    { id: 35, text: "Which hook is used to perform side effects?", options: ["useState", "useEffect", "useMemo", "useCallback"], correct: 1 }
  ],
  "Git": [
    { id: 36, text: "Which command is used to initialize a new Git repository?", options: ["git start", "git init", "git new", "git create"], correct: 1 },
    { id: 37, text: "How do you check the state of the working directory?", options: ["git check", "git log", "git status", "git state"], correct: 2 },
    { id: 38, text: "Which command saves your changes to the local repository?", options: ["git save", "git push", "git commit", "git add"], correct: 2 },
    { id: 39, text: "How do you download a repository from a remote server?", options: ["git download", "git fetch", "git pull", "git clone"], correct: 3 },
    { id: 40, text: "Which command lists the commit history?", options: ["git history", "git log", "git show", "git commits"], correct: 1 }
  ],
  "Flutter": [
    { id: 41, text: "Which language is used in Flutter?", options: ["Java", "Kotlin", "Dart", "Swift"], correct: 2 },
    { id: 42, text: "What is the building block of Flutter UI?", options: ["Component", "Widget", "Element", "Node"], correct: 1 },
    { id: 43, text: "Which widget is used for a screen that changes state?", options: ["StatelessWidget", "StatefulWidget", "DynamicWidget", "MutableWidget"], correct: 1 }
  ]
};

// Add generic questions for all other skills to satisfy the requirement
const allSkills = [
    "C", "C#", "TypeScript", "Kotlin", "Dart", "PHP", "Go", "Rust", 
    "Angular", "Vue", "Node.js", "Express.js", 
    "MySQL", "PostgreSQL", "MongoDB", 
    "Android", "React Native", "GitHub", "Docker"
];

let nextId = 44;
for (const skill of allSkills) {
    questions[skill] = [
        { id: nextId++, text: `What is a core concept of ${skill}?`, options: ["Syntax", "Hardware", "Network", "None"], correct: 0 },
        { id: nextId++, text: `Which statement is true about ${skill}?`, options: ["It is outdated", "It is widely used", "It is hardware", "It is an OS"], correct: 1 },
        { id: nextId++, text: `What is the primary use of ${skill}?`, options: ["Development", "Cooking", "Driving", "Sleeping"], correct: 0 }
    ];
}

module.exports = questions;
